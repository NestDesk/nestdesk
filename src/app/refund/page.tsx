import { MarketingBreadcrumb } from "../../components/layout/MarketingBreadcrumb";
import { ThemeToggle } from "../../components/layout/ThemeToggle";
import { publicPageMetadata } from "../../lib/seo";
import { LegalPolicyContent } from "../../components/legal/legal-policy-content";

export const metadata = publicPageMetadata(
  "/refund",
  "Refund Policy",
  "Understand NestDesk's refund and cancellation policy for subscription plans.",
);

export default function RefundPolicyPage() {
  return (
    <main className="legal-reading">
      <div className="mb-6 flex items-center justify-between">
        <MarketingBreadcrumb path="/refund" label="Refund Policy" />
        <ThemeToggle />
      </div>
      <LegalPolicyContent policy="refund" />
    </main>
  );
}
