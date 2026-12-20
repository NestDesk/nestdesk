import { NextResponse } from "next/server";
import type { MessMenuRow } from "../../../../lib/food-mess";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { getAuthenticatedUser } from "../../../../lib/supabase/server";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const admin = createAdminClient();
  const { data: tenant, error: tenantError } = await admin
    .from("tenants")
    .select("hostel_id, status")
    .eq("auth_user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (tenantError) {
    return NextResponse.json({ error: "Could not verify your stay." }, { status: 500 });
  }
  if (!tenant) return NextResponse.json({ error: "Tenant not found." }, { status: 403 });

  const headers = { "Cache-Control": "private, no-store" };
  if (tenant.status !== "active") {
    return NextResponse.json({ menu: null, inactive: true }, { headers });
  }

  const { data: menu, error } = await admin
    .from("mess_menus")
    .select("hostel_id, menu, is_published, updated_at")
    .eq("hostel_id", tenant.hostel_id)
    .eq("is_published", true)
    .maybeSingle<MessMenuRow>();

  if (error) {
    return NextResponse.json({ error: "Could not load the mess menu." }, { status: 500 });
  }
  return NextResponse.json({ menu }, { headers });
}
