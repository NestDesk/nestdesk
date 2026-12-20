import type { Metadata } from "next";
import { LandingNavbar } from "../../components/layout/LandingNavbar";
import { resolveUserAccountRole } from "../../lib/auth";
import { getAuthenticatedUser } from "../../lib/supabase/server";
import { HelpCenter } from "./HelpCenter";

export const metadata: Metadata = {
  title: "Help Center",
  description:
    "Step-by-step NestDesk guides for property owners and tenants. Set up rooms, join a property, manage rent, find receipts and request repairs.",
  alternates: { canonical: "/help" },
};

export default async function HelpPage() {
  const user = await getAuthenticatedUser();
  const account = user ? await resolveUserAccountRole(user) : null;

  return (
    <>
      <LandingNavbar activeHref="/help" />
      <HelpCenter accountRole={account?.role} />
    </>
  );
}
