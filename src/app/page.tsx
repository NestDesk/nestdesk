import { homeMessage, publicPageMetadata, siteUrl } from "../lib/seo";
import Link from "next/link";
import { Button } from "../components/ui/button";
import { MarketingFooter } from "../components/layout/MarketingFooter";
import { OwnerFaq } from "../components/layout/OwnerFaq";
import { Badge } from "../components/ui/badge";
import { LandingNavbar } from "../components/layout/LandingNavbar";
import { ProductPreview } from "../components/layout/ProductPreview";
import { BusinessValueSection } from "../components/layout/BusinessValueSection";
import { createOwnerPreview } from "../lib/owner-preview";
import { Card, CardContent } from "../components/ui/card";
import { getAuthenticatedUser } from "../lib/supabase/server";
import { formatPlanAmount } from "../lib/subscriptions";
import { WELCOME_CREDIT_DAYS, WELCOME_CREDIT_PAISE } from "../lib/welcome-credit";
import { validateSupabaseEnv } from "../lib/supabase/env-check";
import { PricingSection } from "../components/layout/PricingSection";
import { PromoVideoSection } from "../components/layout/PromoVideoSection";
import { RequestDemoSection } from "../components/layout/RequestDemoSection";
import {
  Building2,
  Gift,
  Zap,
  Users,
  Star,
  MessageSquare,
  BadgeCheck,
  Check,
  MessageCircle,
  Megaphone,
  Utensils,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";

/* ─────────────────────────────────────────────
   DATA
───────────────────────────────────────────── */

const steps = [
  {
    step: "01",
    title: "Create your workspace",
    description: "Register and complete your owner profile.",
  },
  {
    step: "02",
    title: "Invite tenants to your property",
    description: "Share your invite link or QR code, then review applications and assign rooms.",
  },
  {
    step: "03",
    title: "Manage daily operations",
    description: "Track payments and expenses, plan meals and manage maintenance requests.",
  },
];

const testimonials = [
  {
    name: "Sagnik Banerjee",
    role: "Owner, KOLKATA PG & FLAT RENTALS, Kolkata",
    initials: "SB",
    quote:
      "I used to manage 40 tenants in WhatsApp groups and Excel. NestDesk replaced all of that, Rent collection alone saves me many hours a month.",
  },
  {
    name: "Divya Menon",
    role: "Owner, GreenLeaf PG, Bangalore",
    initials: "DM",
    quote:
      "The dashboard is simple to use and my team learned it quickly. We now track payments and maintenance without messy spreadsheets.",
  },
  {
    name: "Arjun Patel",
    role: "Owner, City Stay PG, Ahmedabad",
    initials: "AP",
    quote:
      "The tenant review flow and payment tracking are much clearer now. I can check room occupancy and tenant status in minutes.",
  },
];

const trustBadges = [
  { icon: BadgeCheck, label: "Property setup in 2 minutes" },
  { icon: Zap, label: "Fast rent tracking" },
  { icon: Building2, label: "Live occupancy visibility" },
  { icon: MessageSquare, label: "Maintenance requests" },
  { icon: MessageCircle, label: "WhatsApp rent reminders" },
  { icon: Utensils, label: "Food & mess management" },
  { icon: Megaphone, label: "Broadcast tenant notices" },
  { icon: Users, label: "Owner and tenant dashboards" },
];

const walkthroughPath = "/storage/v1/object/public/landing-videos/nestdesk-promo-video.mp4";

function getWalkthroughUrl() {
  const { url } = validateSupabaseEnv();
  const configured = process.env.PROMO_VIDEO_URL?.trim();
  const current = new URL(walkthroughPath, url);
  if (!configured) return current.href;

  // The standard public object belongs to the active project, even after a migration.
  // Leave custom video files, signed URLs and external CDNs untouched.
  const source = new URL(configured, current);
  if (
    source.hostname.endsWith(".supabase.co") &&
    source.pathname === walkthroughPath &&
    !source.search
  ) {
    return current.href;
  }
  return configured;
}

const description =
  "Manage your PG or hostel with NestDesk. Track rent, check bed availability, onboard tenants and send WhatsApp rent reminders across India. Start free.";

export const metadata = {
  ...publicPageMetadata("/", "PG & Hostel Management Software in India", description),
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION?.trim() || undefined },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "NestDesk",
      "@id": `${siteUrl}/#organization`,
      url: siteUrl,
      logo: `${siteUrl}/nestdesk.svg`,
      contactPoint: {
        "@type": "ContactPoint",
        email: "support@nestdesk.in",
        contactType: "customer support",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: "NestDesk",
      publisher: { "@id": `${siteUrl}/#organization` },
      inLanguage: "en-IN",
      description,
    },
    {
      "@type": "SoftwareApplication",
      name: "NestDesk",
      "@id": `${siteUrl}/#software`,
      url: siteUrl,
      publisher: { "@id": `${siteUrl}/#organization` },
      description,
      image: `${siteUrl}/social-preview.png`,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      offers: {
        "@type": "Offer",
        url: `${siteUrl}/pricing`,
        price: 0,
        priceCurrency: "INR",
        description: "Free plan available",
      },
    },
  ],
};

/* ─────────────────────────────────────────────
   PAGE
───────────────────────────────────────────── */

export default async function LandingPage() {
  const [user, preview] = await Promise.all([getAuthenticatedUser(), createOwnerPreview()]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="landing relative min-h-dvh overflow-x-clip">
        <LandingNavbar />

        {/* ── Hero ───────────────────────────────── */}
        <main>
          <section className="home-hero">
            <div className="home-copy">
              <div className="home-kicker">
                <BadgeCheck aria-hidden="true" className="size-[18px] shrink-0 text-primary" />
                {homeMessage.audience}
              </div>
              <h1>
                {homeMessage.lead} <span>{homeMessage.highlight}</span>
              </h1>
              <p className="home-description">
                Track rent, find vacant beds and send WhatsApp reminders.
                Manage tenants and maintenance across your properties from one dashboard.
              </p>
              {!user && (
                <div className="mt-5 text-sm leading-relaxed">
                  <p className="inline-flex items-center gap-2 font-semibold text-primary">
                    <Gift aria-hidden="true" className="size-4 shrink-0" />
                    New owners get {formatPlanAmount(WELCOME_CREDIT_PAISE)} in welcome credit
                  </p>
                  <p className="mt-0.5 text-balance text-muted-foreground">
                    Get your first month of Starter free or save on Micro or Pro.{" "}
                    <Link href="#pricing" className="font-medium text-foreground underline underline-offset-4">
                      See plans
                    </Link>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Monthly plans only. Redeem within {WELCOME_CREDIT_DAYS} days of verified signup.
                  </p>
                </div>
              )}
              <div className="home-actions">
                <Button asChild size="lg">
                  <Link href={user ? "/dashboard" : "/register"}>
                    {user ? "My dashboard" : "Join as owner FREE"}
                    <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/join">
                    Join as tenant
                    <ArrowUpRight />
                  </Link>
                </Button>
              </div>
              <div className="home-fine">
                <p><Link href="#request-demo" className="font-medium text-primary underline-offset-4 hover:underline">Prefer a walkthrough? Request a free demo</Link></p>
                {!user && (
                  <p>
                    Already using NestDesk?{" "}
                    <Link
                      href="/login"
                      className="font-medium text-foreground underline-offset-4 hover:underline"
                    >
                      Log in
                    </Link>
                  </p>
                )}
                <p className="home-benefits">
                  {["Free plan available", "No contracts", "No setup fees"].map((label) => (
                    <span key={label}>
                      <Check aria-hidden="true" />
                      {label}
                    </span>
                  ))}
                </p>
              </div>
            </div>
            <ProductPreview preview={preview} />
          </section>
          <div className="home-trust">
            <ul tabIndex={0} className="mx-auto flex max-w-7xl">
              {trustBadges.map(({ icon: Icon, label }) => (
                <li key={label}>
                  <Icon aria-hidden="true" />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>

          <RequestDemoSection />

          {/* ── How It Works ───────────────────────── */}
          <section id="how-it-works" className="border-b bg-muted/20">
            <div className="mx-auto max-w-7xl">
              <div className="text-center">
                <h2>Up and running in minutes</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  From signup to your first tenant in three steps.
                </p>
              </div>
              <ol className="mt-5 grid gap-4 md:grid-cols-3 lg:gap-8">
                {steps.map(({ step, title, description }) => (
                  <li key={step} className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-sm font-semibold text-primary"
                    >
                      {step}
                    </span>
                    <div>
                      <h3 className="text-base font-semibold leading-5 tracking-tight">{title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* ── Video walkthrough ─────────────────── */}
          <PromoVideoSection videoUrl={getWalkthroughUrl()} />

          {/* ── Features ───────────────────────────── */}
          <BusinessValueSection preview={preview} />

          {/* ── Testimonials ───────────────────────── */}
          <section className="testimonials">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <div className="mb-9 max-w-2xl">
                <Badge
                  variant="secondary"
                  className="mb-4 rounded-full px-4 py-1.5 text-xs font-medium uppercase tracking-wider"
                >
                  Trusted by owners
                </Badge>
                <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  Owners love NestDesk
                </h2>
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                {testimonials.map(({ name, role, initials, quote }) => (
                  <Card key={name} className="rounded-2xl border-border/60 bg-card shadow-none">
                    <CardContent className="flex h-full flex-col p-8">
                      <div className="mb-6 flex gap-0.5" role="img" aria-label="5 out of 5 stars">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            strokeWidth={1.5}
                            className="size-4 fill-amber-400 text-amber-500 dark:fill-amber-300 dark:text-amber-400"
                          />
                        ))}
                      </div>
                      <p className="mb-8 flex-1 text-lg leading-relaxed text-foreground">
                        &ldquo;{quote}&rdquo;
                      </p>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                          {initials}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground">{name}</p>
                          <p className="text-xs text-muted-foreground">{role}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* ── Pricing ────────────────────────────── */}
          <PricingSection userId={user?.id} />
          <OwnerFaq />
        </main>
        <MarketingFooter />
      </div>
    </>
  );
}
