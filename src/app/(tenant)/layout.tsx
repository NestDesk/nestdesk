import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { resolveUserAccountRole } from "../../lib/auth";
import { getAuthenticatedUser } from "../../lib/supabase/server";
import { createAdminClient } from "../../lib/supabase/admin";
import { TenantShell } from "../../components/layout/TenantShell";
import { getPortalAccount } from "../../lib/portal-account";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function TenantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const roleState = await resolveUserAccountRole(user);
  if (roleState.role === "owner") {
    redirect("/dashboard");
  }

  if (roleState.role === "unknown") {
    redirect("/onboarding");
  }

  const admin = createAdminClient();
  const { data: tenant } = await admin
    .from("tenants")
    .select("full_name")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!tenant) {
    redirect("/onboarding");
  }

  return <TenantShell account={getPortalAccount(user, "Tenant", tenant.full_name)}>{children}</TenantShell>;
}
