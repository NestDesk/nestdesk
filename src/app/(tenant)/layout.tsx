import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { resolveUserAccountRole } from "../../lib/auth";
import { getAuthenticatedUser } from "../../lib/supabase/server";
import { createAdminClient } from "../../lib/supabase/admin";
import { TenantShell, TenantUnavailable } from "../../components/layout/TenantShell";
import { getPortalAccount } from "../../lib/portal-account";
import "./tenant/profile/tenant-profile.css";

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
  const { data: tenant, error } = await admin
    .from("tenants")
    .select("full_name, phone_verified")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  // The proxy sends known tenant accounts back here from owner onboarding.
  // Keep retry and sign-out available even if the linked stay cannot be read.
  return (
    <TenantShell
      account={getPortalAccount(user, "Tenant", tenant?.full_name)}
      isPhoneVerified={tenant ? Boolean(tenant.phone_verified) : undefined}
    >
      {tenant ? children : <TenantUnavailable missing={!error} />}
    </TenantShell>
  );
}
