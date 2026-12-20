import { NextRequest, NextResponse } from "next/server";
import { verifyPhoneVerificationToken } from "../../../lib/otp/token";
import { verifyCityStateForPincode } from "../../../lib/pincode";
import { z } from "zod";
import { createAdminClient } from "../../../lib/supabase/admin";
import { getAuthenticatedUser } from "../../../lib/supabase/server";
import { normalizeIndianPhone } from "../../../lib/phone";

const onboardingSchema = z.object({
  // Owner details
  phone: z.string().regex(/^\d{10}$/, "Enter a valid 10-digit phone number."),
  phoneVerificationToken: z.string().optional(),
  addressLine1: z.string().min(5).max(200),
  addressLine2: z.string().max(150).optional(),
  landmark: z.string().max(100).optional(),
  city: z.string().min(2).max(100),
  state: z.string().min(2).max(100),
  ownerPincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit pincode."),
});

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "unknown"
  );
}

function getUserFullName(user: {
  user_metadata?: Record<string, unknown>;
}): string | null {
  const metaFullName = user.user_metadata?.full_name;
  if (typeof metaFullName === "string" && metaFullName.trim().length >= 2) {
    return metaFullName.trim();
  }
  return null;
}

function toTenDigitPhone(raw: string | null | undefined): string {
  return String(raw ?? "")
    .replace(/\D/g, "")
    .slice(-10);
}

function normalizeOptionalText(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createAdminClient();
  const ownerResult = await admin
    .from("owners")
    .select(
      "id, full_name, phone, address_line1, address_line2, landmark, city, state, pincode, onboarding_completed",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (ownerResult.error) {
    return NextResponse.json({ error: ownerResult.error.message }, { status: 500 });
  }

  const owner = ownerResult.data;
  return NextResponse.json({
    success: true,
    userId: user.id,
    ownerName: owner?.full_name || getUserFullName(user) || user.email?.split("@")[0] || "Owner",
    onboardingCompleted: owner?.onboarding_completed ?? false,
    ownerData: owner ? {
      phone: toTenDigitPhone(owner.phone),
      addressLine1: owner.address_line1 ?? "",
      addressLine2: owner.address_line2 ?? "",
      landmark: owner.landmark ?? "",
      city: owner.city ?? "",
      state: owner.state ?? "",
      ownerPincode: owner.pincode ?? "",
    } : null,
  });
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Validation failed.";
    return NextResponse.json({ error: firstError }, { status: 400 });
  }

  const data = parsed.data;
  const admin = createAdminClient();
  // A retry after a lost response must not need a new OTP or postal lookup.
  const existingByUserId = await admin
    .from("owners")
    .select("id, onboarding_completed")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingByUserId.error) {
    return NextResponse.json(
      { error: existingByUserId.error.message },
      { status: 500 },
    );
  }

  const existing = existingByUserId.data;

  if (existing?.onboarding_completed) {
    return NextResponse.json(
      { success: true, redirectTo: "/dashboard" },
      { status: 200 },
    );
  }

  const normalizedPhone = normalizeIndianPhone(data.phone);
  const proof = data.phoneVerificationToken;
  let verified;
  try {
    verified = proof ? verifyPhoneVerificationToken(proof) : null;
  } catch {
    verified = null;
  }
  if (verified?.purpose !== "register-owner-phone" || verified.phoneE164 !== normalizedPhone) {
    return NextResponse.json({ error: "Please verify your phone number again." }, { status: 422 });
  }

  const validLocation = await verifyCityStateForPincode(data.ownerPincode, data.city, data.state)
    .catch(() => null);
  if (validLocation === null) {
    return NextResponse.json({ error: "Unable to check this pincode right now. Please try again." }, { status: 502 });
  }
  if (!validLocation) {
    return NextResponse.json({ error: "Pincode does not match the provided city and state." }, { status: 400 });
  }

  // Recheck both account types after the OTP prompt, excluding only this owner.
  const phones = [normalizedPhone, data.phone];
  const [otherOwner, tenant] = await Promise.all([
    admin.from("owners").select("id").in("phone", phones).neq("user_id", user.id).limit(1).maybeSingle(),
    admin.from("tenants").select("id").in("phone", phones).limit(1).maybeSingle(),
  ]);
  if (otherOwner.error || tenant.error) {
    return NextResponse.json({ error: "Could not check your phone number." }, { status: 500 });
  }
  if (otherOwner.data || tenant.data) {
    return NextResponse.json({ error: "This mobile number is already registered." }, { status: 409 });
  }

  // A single write prevents a partially saved profile from blocking a retry.
  const ownerPayload = {
    user_id: user.id,
    full_name: getUserFullName(user) || "Owner",
    email: user.email?.trim().toLowerCase() ?? null,
    phone: normalizedPhone,
    address_line1: data.addressLine1.trim(),
    address_line2: normalizeOptionalText(data.addressLine2),
    landmark: normalizeOptionalText(data.landmark),
    city: data.city.trim(),
    state: data.state.trim(),
    pincode: data.ownerPincode,
    kyc_address_verified: false,
    phone_verified: true,
    phone_verified_at: new Date().toISOString(),
    onboarding_completed: true,
  };

  const ownerResult = await admin
    .from("owners")
    .upsert(ownerPayload, { onConflict: "user_id" })
    .select("id")
    .single();

  if (ownerResult.error || !ownerResult.data) {
    return NextResponse.json(
      {
        error: ownerResult.error?.message ?? "Failed to save owner profile.",
      },
      { status: 500 },
    );
  }

  const owner = ownerResult.data;

  await admin.from("audit_logs").insert({
    owner_id: owner.id,
    user_id: user.id,
    action: existing ? "UPDATE" : "CREATE",
    table_name: "owners",
    record_id: owner.id,
    new_value: {
      full_name: ownerPayload.full_name,
      phone: normalizedPhone,
      address_line1: ownerPayload.address_line1,
      address_line2: ownerPayload.address_line2,
      landmark: ownerPayload.landmark,
      city: ownerPayload.city,
      state: ownerPayload.state,
      pincode: ownerPayload.pincode,
    },
    ip_address: getClientIp(request),
  });

  return NextResponse.json({ success: true, redirectTo: "/dashboard" });
}
