import { ThemeToggle } from "../../components/layout/ThemeToggle";
import type { Metadata } from "next";
import { LegalPolicyContent } from "../../components/legal/legal-policy-content";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Review the Terms of Service governing your use of NestDesk's property management platform.",
  alternates: { canonical: "/terms" },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <div className="legal-reading">
      <div className="mb-4 flex justify-end"><ThemeToggle /></div>
      <LegalPolicyContent policy="terms" />
    </div>
  );
}
