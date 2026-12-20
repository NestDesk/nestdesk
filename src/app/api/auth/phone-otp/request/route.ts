import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { normalizeIndianPhone } from "../../../../../lib/phone";
import { getOtpTtlSeconds } from "../../../../../lib/otp/config";
import { requestOwnerPhoneOtp } from "../../../../../lib/otp/service";
import { createPhoneVerificationToken } from "../../../../../lib/otp/token";
import { createAdminClient } from "../../../../../lib/supabase/admin";
import { getAuthenticatedUser } from "../../../../../lib/supabase/server";

const requestSchema = z.object({
  phone: z.string().min(10, "Enter a valid phone number."),
  purpose: z.literal("register-owner-phone"),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed." },
      { status: 400 },
    );
  }

  try {
    const phoneE164 = normalizeIndianPhone(parsed.data.phone);
    const tenDigitPhone = phoneE164.slice(-10);
    const admin = createAdminClient();

    const [ownerMatch, tenantMatch] = await Promise.all([
      admin
        .from("owners")
        .select("user_id, onboarding_completed")
        .in("phone", [phoneE164, tenDigitPhone])
        .maybeSingle(),
      admin
        .from("tenants")
        .select("id")
        .in("phone", [phoneE164, tenDigitPhone])
        .maybeSingle(),
    ]);

    if (ownerMatch.error) {
      throw new Error(ownerMatch.error.message);
    }

    if (tenantMatch.error) {
      throw new Error(tenantMatch.error.message);
    }

    // The same endpoint also serves anonymous sales enquiries.
    const canResume = ownerMatch.data && !ownerMatch.data.onboarding_completed
      && (await getAuthenticatedUser())?.id === ownerMatch.data.user_id;
    if ((ownerMatch.data && !canResume) || tenantMatch.data) {
      return NextResponse.json(
        {
          error: "This mobile number is already registered. Please sign in or use another number.",
        },
        { status: 409 },
      );
    }

    const result = await requestOwnerPhoneOtp({
      phoneE164,
      purpose: parsed.data.purpose,
    });
    if (!result.reqId) {
      return NextResponse.json({ error: "Could not start verification. Please request another code." }, { status: 502 });
    }

    return NextResponse.json({
      success: true,
      mode: result.mode,
      devOtpHint: result.devOtpHint,
      reqId: createPhoneVerificationToken({
        phoneE164,
        purpose: "register-owner-phone-request",
        reqId: result.reqId,
        exp: Date.now() + getOtpTtlSeconds() * 1000,
      }),
      message:
        result.mode === "msg91"
          ? "OTP sent to your WhatsApp number."
          : "DEV mode OTP generated.",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to send OTP." },
      { status: 400 },
    );
  }
}
