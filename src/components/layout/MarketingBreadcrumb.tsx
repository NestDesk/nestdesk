import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { siteUrl } from "../../lib/seo";

export function MarketingBreadcrumb({ path, label }: { path: string; label: string }) {
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
      { "@type": "ListItem", position: 2, name: label, item: `${siteUrl}${path}` },
    ],
  };

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, "\\u003c") }} />
      <Link href="/" className="hover:text-primary hover:underline">Home</Link>
      <ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />
      <span aria-current="page">{label}</span>
    </nav>
  );
}
