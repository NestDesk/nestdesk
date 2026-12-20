import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "../../../../lib/supabase/server";
import { createAdminClient } from "../../../../lib/supabase/admin";
import {
  isValidAadhaarNumber,
  normalizeAadhaarNumber,
} from "../../../../lib/aadhaar";
import { encryptAadhaar, hashAadhaar } from "../../../../lib/aadhaar-encryption";
import { normalizeIndianPhone, normalizeIndianPhoneDigits } from "../../../../lib/phone";
import { getTenantProfileCompletion } from "../../../../lib/tenant-profile-completion";

const TENANT_DOCS_BUCKET = "tenant-documents";

/**
 * Cleanup orphaned documents from pending signups.
 * Deletes documents older than 24 hours that belong to rows that are truly orphaned
 * (pending tenants without an auth user link).
 * Runs as fire-and-forget to avoid blocking the main request.
 */
async function cleanupOrphanedDocuments(
  admin: ReturnType<typeof createAdminClient>,
): Promise<void> {
  try {
    const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    // Find orphaned pending rows older than 24 hours.
    // Important: pending tenants with auth_user_id are valid registrations waiting
    // for owner approval, so their uploaded documents must never be purged here.
    const { data: orphanedTenants, error: queryError } = await admin
      .from("tenants")
      .select("id, auth_user_id, profile_photo_path, govt_id_front_path, govt_id_back_path, alternate_id_path")
      .eq("status", "pending")
      .is("auth_user_id", null)
      .lt("created_at", cutoffTime);

    if (queryError || !orphanedTenants) return;

    const pathsToDelete: string[] = [];
    for (const tenant of orphanedTenants) {
      if (tenant.profile_photo_path) pathsToDelete.push(tenant.profile_photo_path);
      if (tenant.govt_id_front_path) pathsToDelete.push(tenant.govt_id_front_path);
      if (tenant.govt_id_back_path) pathsToDelete.push(tenant.govt_id_back_path);
      if (tenant.alternate_id_path) pathsToDelete.push(tenant.alternate_id_path);
    }

    if (pathsToDelete.length > 0) {
      await admin.storage.from(TENANT_DOCS_BUCKET).remove(pathsToDelete).catch(() => {});
    }
  } catch {
    // Silently fail; cleanup is best-effort and should not impact user experience
  }
}

async function createSignedUrls(
  paths: Array<string | null>,
  admin: ReturnType<typeof createAdminClient>,
): Promise<Map<string, string>> {
  const uniquePaths = Array.from(
    new Set(paths.filter((path): path is string => Boolean(path))),
  );
  const signedUrls = new Map<string, string>();

  if (uniquePaths.length === 0) {
    return signedUrls;
  }

  const { data, error } = await admin.storage
    .from(TENANT_DOCS_BUCKET)
    .createSignedUrls(uniquePaths, 60 * 30);

  if (error || !data) {
    return signedUrls;
  }

  for (const entry of data) {
    if (entry.path && entry.signedUrl) {
      signedUrls.set(entry.path, entry.signedUrl);
    }
  }

  return signedUrls;
}

// ── GET /api/tenant/profile ──────────────────────────────────────────────────
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: tenant, error: tenantError } = await admin
    .from("tenants")
    .select(
      "id, full_name, email, phone, phone_verified, phone_verified_at, status, occupation_type, institution_name, govt_id_type, govt_id_last4, govt_id_front_path, govt_id_back_path, aadhar_last4, profile_photo_path, alternate_id_path, first_activated_at, join_date, move_out_date, rooms(room_number), hostels!tenants_hostel_id_fkey(name, address, city, state, pincode, property_type)",
    )
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (tenantError) {
    return NextResponse.json({ error: "Could not load your profile." }, { status: 500 });
  }

  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found." }, { status: 404 });
  }

  const hostel = Array.isArray(tenant.hostels) ? tenant.hostels[0] : tenant.hostels;
  const room = Array.isArray(tenant.rooms) ? tenant.rooms[0] : tenant.rooms;

  const completion = getTenantProfileCompletion(tenant);

  // Trigger cleanup of orphaned documents in background (fire-and-forget)
  cleanupOrphanedDocuments(admin).catch(() => {});

  const signedUrls = await createSignedUrls(
    [
      tenant.profile_photo_path,
      tenant.govt_id_front_path,
      tenant.govt_id_back_path,
      tenant.alternate_id_path,
    ],
    admin,
  );
  const profilePhotoUrl = tenant.profile_photo_path
    ? signedUrls.get(tenant.profile_photo_path) ?? null
    : null;
  const govtFrontUrl = tenant.govt_id_front_path
    ? signedUrls.get(tenant.govt_id_front_path) ?? null
    : null;
  const govtBackUrl = tenant.govt_id_back_path
    ? signedUrls.get(tenant.govt_id_back_path) ?? null
    : null;
  const alternateIdUrl = tenant.alternate_id_path
    ? signedUrls.get(tenant.alternate_id_path) ?? null
    : null;

  return NextResponse.json({
    tenant: {
      id: tenant.id,
      full_name: tenant.full_name,
      email: tenant.email,
      phone: tenant.phone,
      phone_verified: tenant.phone_verified ?? false,
      phone_verified_at: tenant.phone_verified_at ?? null,
      status: tenant.status,
      occupation_type: tenant.occupation_type,
      institution_name: tenant.institution_name,
      govt_id_type: tenant.govt_id_type ?? null,
      govt_id_last4: tenant.govt_id_last4 ?? null,
      govt_id_front_path: tenant.govt_id_front_path ?? null,
      govt_id_back_path: tenant.govt_id_back_path ?? null,
      aadhar_last4: tenant.aadhar_last4,
      profile_photo_path: tenant.profile_photo_path,
      alternate_id_path: tenant.alternate_id_path,
      profile_photo_url: profilePhotoUrl,
      govt_id_front_url: govtFrontUrl,
      govt_id_back_url: govtBackUrl,
      alternate_id_url: alternateIdUrl,
      first_activated_at: tenant.first_activated_at,
      join_date: tenant.join_date,
      move_out_date: tenant.move_out_date,
      room_number: room?.room_number ?? null,
      hostel_name: hostel?.name ?? null,
      hostel_address: hostel?.address ?? null,
      hostel_city: hostel?.city ?? null,
      hostel_state: hostel?.state ?? null,
      hostel_pincode: hostel?.pincode ?? null,
      property_type: hostel?.property_type ?? null,
      profile_completion_percentage: completion.percentage,
      profile_completion_missing: completion.missingFields,
      profile_completion_counts: {
        complete: completion.completeCount,
        total: completion.totalCount,
      },
    },
  });
}

// ── PATCH /api/tenant/profile ────────────────────────────────────────────────
const updateSchema = z.object({
  fullName: z.string().min(2, "Name must be at least 2 characters.").max(100),
  phone: z
    .string()
    .trim()
    .refine((value) => !value || normalizeIndianPhoneDigits(value).length === 10, "Phone must be a valid Indian mobile number.")
    .or(z.literal(""))
    .optional(),
  occupationType: z
    .enum(["student", "working_professional", "business", "other"])
    .optional(),
  institutionName: z
    .string()
    .trim()
    .min(2, "Institution name must be at least 2 characters.")
    .max(120),
  aadharNumber: z
    .string()
    .regex(/^\d{12}$/)
    .optional(),
  govtIdType: z
    .string()
    .max(80)
    .optional()
    .transform((value) => value?.trim()),
  govtIdNumber: z
    .string()
    .max(80)
    .optional()
    .transform((value) => value?.trim()),
});

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const { data: tenant } = await admin
    .from("tenants")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found." }, { status: 404 });
  }

  const normalizedAadhaar = parsed.data.aadharNumber
    ? normalizeAadhaarNumber(parsed.data.aadharNumber)
    : undefined;

  const rawGovtIdType = parsed.data.govtIdType?.trim();
  const rawGovtIdNumber = parsed.data.govtIdNumber?.trim();
  const normalizedGovtIdNumber = rawGovtIdNumber
    ? rawGovtIdNumber.replace(/\s+/g, " ").trim()
    : null;
  const normalizedGovtIdType = rawGovtIdType || undefined;

  if (normalizedGovtIdType === "Aadhaar" && normalizedGovtIdNumber) {
    const aadhaarValue = normalizeAadhaarNumber(normalizedGovtIdNumber);
    if (!isValidAadhaarNumber(aadhaarValue)) {
      return NextResponse.json(
        { error: "Invalid Aadhaar number." },
        { status: 400 },
      );
    }
  } else if (normalizedAadhaar && !isValidAadhaarNumber(normalizedAadhaar)) {
    return NextResponse.json(
      { error: "Invalid Aadhaar number." },
      { status: 400 },
    );
  }

  const normalizedPhoneDigits = parsed.data.phone
    ? normalizeIndianPhoneDigits(parsed.data.phone)
    : "";
  const normalizedPhone = normalizedPhoneDigits
    ? normalizeIndianPhone(normalizedPhoneDigits)
    : null;

  const currentPhone = (await admin.from("tenants").select("phone").eq("id", tenant.id).maybeSingle()).data?.phone ?? null;
  const currentPhoneDigits = normalizeIndianPhoneDigits(currentPhone ?? "");
  const phoneChanged = parsed.data.phone !== undefined && normalizedPhoneDigits !== currentPhoneDigits;

  const govtIdLast4 = normalizedGovtIdNumber
    ? normalizedGovtIdNumber.replace(/\D/g, "").slice(-4) || normalizedGovtIdNumber.slice(-4)
    : undefined;
  const govtIdHash = normalizedGovtIdNumber
    ? hashAadhaar(normalizedGovtIdNumber.replace(/\s+/g, ""))
    : undefined;
  const isGovtIdUpdate = parsed.data.govtIdNumber !== undefined;
  const isAadhaarGovtId = normalizedGovtIdType === "Aadhaar" && Boolean(normalizedGovtIdNumber);
  const normalizedInstitutionName = parsed.data.institutionName?.trim();

  const { error } = await admin
    .from("tenants")
    .update({
      full_name: parsed.data.fullName,
      phone: normalizedPhone,
      phone_verified: phoneChanged ? false : undefined,
      phone_verified_at: phoneChanged ? null : undefined,
      occupation_type: parsed.data.occupationType,
      institution_name: parsed.data.institutionName !== undefined
        ? normalizedInstitutionName || null
        : undefined,
      govt_id_type: parsed.data.govtIdType !== undefined ? normalizedGovtIdType ?? null : undefined,
      govt_id_number: parsed.data.govtIdNumber !== undefined ? normalizedGovtIdNumber ?? null : undefined,
      govt_id_number_hash: parsed.data.govtIdNumber !== undefined ? govtIdHash ?? null : undefined,
      govt_id_last4: parsed.data.govtIdNumber !== undefined ? govtIdLast4 ?? null : undefined,
      aadhar_number: normalizedAadhaar
        ? encryptAadhaar(normalizedAadhaar)
        : isAadhaarGovtId
          ? encryptAadhaar(normalizeAadhaarNumber(normalizedGovtIdNumber!))
          : isGovtIdUpdate
            ? null
            : undefined,
      aadhar_number_hash: normalizedAadhaar
        ? hashAadhaar(normalizedAadhaar)
        : isAadhaarGovtId
          ? hashAadhaar(normalizeAadhaarNumber(normalizedGovtIdNumber!))
          : isGovtIdUpdate
            ? null
            : undefined,
      aadhar_last4: normalizedAadhaar
        ? normalizedAadhaar.slice(-4)
        : isAadhaarGovtId
          ? normalizeAadhaarNumber(normalizedGovtIdNumber!).slice(-4)
          : isGovtIdUpdate
            ? null
            : undefined,
      updated_at: new Date().toISOString(),
    })
    .eq("id", tenant.id);

  if (error) {
    if (
      error.message
        .toLowerCase()
        .includes("idx_tenants_aadhar_number_hash_unique") ||
      error.message.toLowerCase().includes("aadhar_number_hash") ||
      error.message
        .toLowerCase()
        .includes("idx_tenants_govt_id_number_hash_unique") ||
      error.message.toLowerCase().includes("govt_id_number_hash")
    ) {
      return NextResponse.json(
        { error: "This government ID number is already linked to another tenant." },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
