import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import { ThemeProvider } from "../providers/ThemeProvider";

import { Analytics } from "@vercel/analytics/next";

import "./globals.css";
import "./interactions.css";
import "./public.css";
import "./workspace.css";
import "./overview.css";
import "./operations.css";
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://nestdesk.in";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "NestDesk – PG & Hostel Management Software",
    template: "%s | NestDesk",
  },
  description:
    "NestDesk is a modern property management platform for PGs, co-living spaces, hostels, and rentals. Manage tenants, rent, notices, and maintenance from one dashboard.",
  keywords: [
    "PG management software",
    "hostel management system",
    "co-living property management",
    "rental management software",
    "tenant management",
    "property management India",
  ],
  authors: [{ name: "NestDesk", url: siteUrl }],
  creator: "NestDesk",
  publisher: "NestDesk",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
    },
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: "NestDesk",
    title: "NestDesk – PG & Hostel Management Software",
    description:
      "Manage tenants, rent, notices, and maintenance for your PG, hostel, or co-living space with NestDesk.",
    images: [
      {
        url: "/og-image.svg",
        width: 1200,
        height: 630,
        alt: "NestDesk property management dashboard",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "NestDesk – PG & Hostel Management Software",
    description:
      "Manage tenants, rent, notices, and maintenance for your PG, hostel, or co-living space with NestDesk.",
    images: ["/og-image.svg"],
  },
  icons: {
    icon: "/nestdesk.svg",
    shortcut: "/nestdesk.svg",
    apple: "/favicon.ico",
  },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <body className="font-sans">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          {children}

          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  );
}
