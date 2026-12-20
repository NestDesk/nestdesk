import { MarketingBreadcrumb } from "../../components/layout/MarketingBreadcrumb";
import { ThemeToggle } from "../../components/layout/ThemeToggle";
import { publicPageMetadata } from "../../lib/seo";
import { LegalPolicyContent } from "../../components/legal/legal-policy-content";

export const metadata = publicPageMetadata(
  "/terms",
  "Terms of Service",
  "Review the Terms of Service governing your use of NestDesk's property management platform.",
);

export default function TermsPage() {
  return (
    <main className="legal-reading">
      <div className="mb-6 flex items-center justify-between">
        <MarketingBreadcrumb path="/terms" label="Terms of Service" />
        <ThemeToggle />
      </div>
      <LegalPolicyContent policy="terms" />
    </main>
  );
}
