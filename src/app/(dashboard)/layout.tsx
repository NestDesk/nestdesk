import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOwnerAccountResult, resolveUserAccountRole } from "../../lib/auth";
import { getAuthenticatedUser } from "../../lib/supabase/server";
import { DashboardShell, OwnerLoadError } from "../../components/layout/DashboardShell";
import { getPortalAccount } from "../../lib/portal-account";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const roleState = await resolveUserAccountRole(user);
  if (roleState.role === "tenant") {
    redirect("/tenant/dashboard");
  }

  const { data: owner, error } = await getOwnerAccountResult(user.id);
  if (error) {
    return <OwnerLoadError message="Could not load your owner account." />;
  }

  if (!owner?.onboarding_completed) {
    redirect("/onboarding");
  }

  return (
    <DashboardShell isPhoneVerified={owner.phone_verified} account={getPortalAccount(user, "Owner", owner.full_name)}>
      {children}
    </DashboardShell>
  );
}
