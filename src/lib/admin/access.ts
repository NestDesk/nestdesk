import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "../supabase/server";
import { getAdminRole } from "./staff";
import { ADMIN_PERMISSIONS, type AdminPermission } from "./permissions";

type Required = AdminPermission | readonly AdminPermission[];

export async function requireAdmin(required: Required = "overview") {
  const user = await getAuthenticatedUser();
  const role = user ? await getAdminRole(user) : null;
  const permissions = role ? ADMIN_PERMISSIONS[role] : [];
  const granted =
    typeof required === "string"
      ? permissions.includes(required)
      : required.some((permission) => permissions.includes(permission));

  if (!user || !role || !granted) {
    return {
      user: null,
      role: null,
      permissions: [] as readonly AdminPermission[],
      denied: NextResponse.json({ error: "Forbidden" }, { status: user ? 403 : 401 }),
    } as const;
  }
  return { user, role, permissions, denied: null } as const;
}

export async function requireAdminPage(required: Required = "overview") {
  const access = await requireAdmin(required);
  if (access.denied) {
    if (access.denied.status === 401) redirect("/login");
    redirect(required === "overview" ? "/dashboard" : "/admin");
  }
  return access;
}
