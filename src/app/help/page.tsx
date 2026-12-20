import { publicPageMetadata } from "../../lib/seo";
import { MarketingFooter } from "../../components/layout/MarketingFooter";
import { LandingNavbar } from "../../components/layout/LandingNavbar";
import { resolveUserAccountRole } from "../../lib/auth";
import { getAuthenticatedUser } from "../../lib/supabase/server";
import { HelpCenter } from "./HelpCenter";

export const metadata = publicPageMetadata(
  "/help",
  "Help Center",
  "Step-by-step NestDesk guides for property owners and tenants. Set up rooms, join a property, manage rent, find receipts and request repairs.",
);

export default async function HelpPage() {
  const user = await getAuthenticatedUser();
  const account = user ? await resolveUserAccountRole(user) : null;

  return (
    <>
      <LandingNavbar activeHref="/help" />
      <HelpCenter accountRole={account?.role} />
      <MarketingFooter />
    </>
  );
}
