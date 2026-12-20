import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import { ThemeProvider } from "../providers/ThemeProvider";

import { siteUrl } from "../lib/seo";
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

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "NestDesk – PG & Hostel Management Software",
    template: "%s | NestDesk",
  },
  description:
    "NestDesk is a modern property management platform for PGs, co-living spaces, hostels, and rentals. Manage tenants, rent, notices, and maintenance from one dashboard.",
  authors: [{ name: "NestDesk", url: siteUrl }],
  creator: "NestDesk",
  publisher: "NestDesk",
  // Only public content pages opt in to indexing with publicPageMetadata.
  robots: { index: false, follow: false },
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
