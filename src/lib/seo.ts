import type { Metadata } from "next";
import type { PublicPagePath } from "./public-routes";

// Authentication callbacks use NEXT_PUBLIC_APP_URL, which may be a preview or local host.
// Search and sharing always point to the public production site.
export const siteUrl = "https://www.nestdesk.in";

export const homeMessage = {
  audience: "PG & hostel management software for owners in India",
  lead: "The modern way to",
  highlight: "manage your property",
};

const shareHeadline = `NestDesk – ${homeMessage.lead} ${homeMessage.highlight}`;

export function publicPageMetadata(path: PublicPagePath, title: string, description: string): Metadata {
  const url = new URL(path, siteUrl).href;
  const pageTitle = `${title} | NestDesk`;
  const shareTitle = path === "/" ? shareHeadline : pageTitle;
  const shareDescription = path === "/"
    ? `${homeMessage.audience}. Track rent, find vacant beds and send WhatsApp reminders from one dashboard.`
    : description;
  const image = {
    url: `${siteUrl}/social-preview.png`,
    width: 1200,
    height: 630,
    alt: `${shareHeadline}. ${homeMessage.audience}.`,
  };

  return {
    title: { absolute: pageTitle },
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "NestDesk",
      url,
      title: shareTitle,
      description: shareDescription,
      images: [image],
    },
    twitter: { card: "summary_large_image", title: shareTitle, description: shareDescription, images: [image] },
  };
}
