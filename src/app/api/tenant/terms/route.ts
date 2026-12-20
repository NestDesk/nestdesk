import { NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";
import { createAdminClient } from "../../../../lib/supabase/admin";

// GET /api/tenant/terms — returns property terms for the authenticated tenant's hostel
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user)
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const admin = createAdminClient();
  const { data: tenant, error: tenantError } = await admin
    .from("tenants")
    .select("hostel_id, hostels!tenants_hostel_id_fkey(name, property_type)")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (tenantError)
    return NextResponse.json({ error: "Could not load property terms." }, { status: 500 });

  if (!tenant)
    return NextResponse.json({ error: "Tenant not found." }, { status: 403 });

  const { data: terms, error: termsError } = await admin
    .from("property_terms")
    .select("content, is_default, updated_at")
    .eq("hostel_id", tenant.hostel_id)
    .maybeSingle();

  if (termsError) {
    return NextResponse.json({ error: "Could not load property terms." }, { status: 500 });
  }

  const hostel =
    // @ts-expect-error supabase nested type
    (tenant.hostels as { name: string; property_type: string | null } | null) ??
    null;

  return NextResponse.json({
    hostel_name: hostel?.name ?? "Your Property",
    property_type: hostel?.property_type ?? null,
    terms: terms ?? null,
  });
}
