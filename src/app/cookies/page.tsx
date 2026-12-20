import { MarketingBreadcrumb } from "../../components/layout/MarketingBreadcrumb";
import { ThemeToggle } from "../../components/layout/ThemeToggle";
import { publicPageMetadata } from "../../lib/seo";
import { LegalPolicyContent } from "../../components/legal/legal-policy-content";

export const metadata = publicPageMetadata(
  "/cookies",
  "Cookie Policy",
  "Learn how NestDesk uses cookies and similar tracking technologies on its platform.",
);

export default function CookiePolicyPage() {
  return (
    <main className="legal-reading">
      <div className="mb-6 flex items-center justify-between">
        <MarketingBreadcrumb path="/cookies" label="Cookie Policy" />
        <ThemeToggle />
      </div>
      <LegalPolicyContent policy="cookies" />
    </main>
  );
}
