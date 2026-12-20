import { MarketingBreadcrumb } from "../../components/layout/MarketingBreadcrumb";
import { ThemeToggle } from "../../components/layout/ThemeToggle";
import { publicPageMetadata } from "../../lib/seo";
import { LegalPolicyContent } from "../../components/legal/legal-policy-content";

export const metadata = publicPageMetadata(
  "/privacy",
  "Privacy Policy",
  "Read NestDesk's Privacy Policy to understand how we collect, use, and protect your data.",
);

export default function PrivacyPolicyPage() {
  return (
    <main className="legal-reading">
      <div className="mb-6 flex items-center justify-between">
        <MarketingBreadcrumb path="/privacy" label="Privacy Policy" />
        <ThemeToggle />
      </div>
      <LegalPolicyContent policy="privacy" />
    </main>
  );
}
