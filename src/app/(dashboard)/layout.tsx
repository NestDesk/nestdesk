import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOwnerAccount, resolveUserAccountRole } from "../../lib/auth";
import { getAuthenticatedUser } from "../../lib/supabase/server";
import { DashboardShell } from "../../components/layout/DashboardShell";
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

  if (roleState.role === "unknown") {
    redirect("/onboarding");
  }

  // Check onboarding completion
  const owner = await getOwnerAccount(user.id);

  if (!owner) {
    redirect("/onboarding");
  }

  if (!owner.onboarding_completed) {
    redirect("/onboarding");
  }

  return (
    <DashboardShell isPhoneVerified={owner.phone_verified} account={getPortalAccount(user, "Owner", owner.full_name)}>
      {children}
    </DashboardShell>
  );
}
