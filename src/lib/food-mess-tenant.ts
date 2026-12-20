import { NextResponse } from "next/server";
import type { MessMenuRow } from "./food-mess";
import { requireMessPlan } from "./food-mess-owner";
import { createAdminClient } from "./supabase/admin";
import { getAuthenticatedUser } from "./supabase/server";

type MessStay = {
  id: string;
  hostel_id: string;
  status: string;
  hostels: { owner_id: string } | null;
};

// Both menu reads and meal choices derive the property and its current owner
// from the authenticated stay. Never accept a tenant or property ID from the UI.
export async function getTenantMessContext() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const admin = createAdminClient();
  const { data: tenant, error } = await admin.from("tenants")
    .select("id, hostel_id, status, hostels(owner_id)")
    .eq("auth_user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle<MessStay>();
  if (error) return NextResponse.json({ error: "Could not verify your stay." }, { status: 500 });
  if (!tenant) return NextResponse.json({ error: "Tenant not found." }, { status: 403 });
  if (tenant.status !== "active") return { state: "inactive" as const };
  if (!tenant.hostels) return { state: "unavailable" as const };

  const denied = await requireMessPlan(admin, tenant.hostels.owner_id);
  if (denied) return denied.status === 403 ? { state: "unavailable" as const } : denied;

  const { data: menu, error: menuError } = await admin.from("mess_menus")
    .select("hostel_id, menu, is_published, updated_at")
    .eq("hostel_id", tenant.hostel_id)
    .eq("is_published", true)
    .maybeSingle<MessMenuRow>();
  if (menuError) return NextResponse.json({ error: "Could not load the mess menu." }, { status: 500 });
  return {
    state: "active" as const, admin, menu,
    stay: { tenant_id: tenant.id, hostel_id: tenant.hostel_id },
  };
}
