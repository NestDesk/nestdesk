import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "../components/ui/button";
import { NavbarLogo } from "../components/layout/Navbar";
import { Badge } from "../components/ui/badge";
import { LandingNavbar } from "../components/layout/LandingNavbar";
import { ProductPreview } from "../components/layout/ProductPreview";
import { Card, CardContent } from "../components/ui/card";
import { Separator } from "../components/ui/separator";
import { getAuthenticatedUser } from "../lib/supabase/server";
import { validateSupabaseEnv } from "../lib/supabase/env-check";
import { LegalPolicyLauncher } from "../components/legal/LegalPolicyLauncher";
import { PricingSection } from "../components/layout/PricingSection";
import { PromoVideoSection } from "../components/layout/PromoVideoSection";
import {
  Building2,
  Zap,
  Users,
  CreditCard,
  Bell,
  FileText,
  BarChart3,
  Star,
  Globe,
  ClipboardList,
  MessageSquare,
  BadgeCheck,
  User,
  Check,
  MessageCircle,
  Megaphone,
  MapPin,
  Phone,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";

/* ─────────────────────────────────────────────
   DATA
───────────────────────────────────────────── */

const features = [
  {
    icon: Users,
    title: "Tenant Lifecycle Management",
    description: "Onboard tenants, check profiles, approve stays, assign rooms and handle move-outs.",
  },
  {
    icon: Building2,
    title: "Property Setup & Occupancy",
    description: "Set up floors, rooms and bed capacity. Check occupancy by property and floor.",
  },
  {
    icon: CreditCard,
    title: "Rent Payments & Billing Periods",
    description: "Record and edit payments, track billing periods and status, and manage receipts.",
  },
  {
    icon: Bell,
    title: "Notices for Tenants",
    description: "Create, publish or withdraw notices in separate owner and tenant views.",
  },
  {
    icon: ClipboardList,
    title: "Owner Operations Console",
    description:
      "Manage rooms, tenants, payments, notices, maintenance and your profile from one dashboard.",
  },
  {
    icon: BarChart3,
    title: "Expense Tracking",
    description: "Categorize expenses, track their status and compare property spending.",
  },
  {
    icon: FileText,
    title: "Tenant KYC Documents",
    description: "Review tenant photos and ID documents through secure, signed links.",
  },
  {
    icon: MessageSquare,
    title: "Maintenance Requests",
    description: "Tenants report issues. Owners update status and comment, with a full request history.",
  },
  {
    icon: User,
    title: "Owner Profile & Account",
    description: "Edit and validate contact details directly on your profile.",
  },
];

const steps = [
  {
    step: "01",
    title: "Create your workspace",
    description: "Register and complete your owner profile.",
  },
  {
    step: "02",
    title: "Set up your property",
    description: "Add floors and rooms, then set room capacity.",
  },
  {
    step: "03",
    title: "Manage daily operations",
    description: "Track payments, expenses, notices and maintenance.",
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
  { icon: Megaphone, label: "Broadcast tenant notices" },
  { icon: Users, label: "Owner + tenant Dashboards" },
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

export const metadata: Metadata = {
  title: "PG & Hostel Management Software | NestDesk",
  description:
    "NestDesk helps PG owners, hostel managers, and co-living operators manage tenants, collect rent, send notices, and track maintenance from one dashboard.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "PG & Hostel Management Software | NestDesk",
    description:
      "Manage tenants, rent, notices, and maintenance for your PG, hostel, or co-living space with NestDesk.",
    url: "/",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "NestDesk",
      url: "https://nestdesk.in",
      logo: "https://nestdesk.in/favicon.ico",
      contactPoint: {
        "@type": "ContactPoint",
        email: "support@nestdesk.in",
        contactType: "customer support",
      },
    },
    {
      "@type": "WebSite",
      url: "https://nestdesk.in",
      name: "NestDesk",
      description:
        "Modern property management platform for PGs, co-living spaces, hostels, and rentals.",
    },
    {
      "@type": "SoftwareApplication",
      name: "NestDesk",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      offers: {
        "@type": "Offer",
        price: "0",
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
  const user = await getAuthenticatedUser();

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
                Built for Hostels, PGs, Colives &amp; Rentals in India
              </div>
              <h1>
                The modern way to <span>manage your property</span>
              </h1>
              <p className="home-description">
                Tenants, rooms, payments, notices, and maintenance for PGs, colives, hostels, and rental
                properties in one simple dashboard.
              </p>
              <div className="home-actions">
                <Button asChild size="lg">
                  <Link href="/register">
                    Join as Owner
                    <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/join">
                    Join as Tenant
                    <ArrowUpRight />
                  </Link>
                </Button>
              </div>
              <div className="home-fine">
                <p>
                  Already using NestDesk?{" "}
                  <Link
                    href="/login"
                    className="font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    Log in
                  </Link>
                </p>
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
            <ProductPreview />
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
          <section id="features" className="py-4 sm:py-4">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <div className="mb-9 max-w-2xl">
                <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  Manage daily operations
                </h2>
                <p className="mt-4 text-lg text-muted-foreground">
                  For PGs, coliving spaces, hostels and rentals.
                </p>
              </div>

              <div className="feature-index grid sm:grid-cols-2 lg:grid-cols-3">
                {features.map(({ icon: Icon, title, description }) => (
                  <Card
                    key={title}
                    className="group rounded-none border-0 border-t bg-transparent shadow-none"
                  >
                    <CardContent className="p-8">
                      <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mb-2 text-lg font-medium text-foreground">{title}</h3>
                      <p className="leading-relaxed text-muted-foreground">{description}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>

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
          <PricingSection isLoggedIn={Boolean(user)} />
        </main>
        {/* ── Footer ─────────────────────────────── */}
        <footer className="border-t border-border bg-background">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1.5fr_1fr]">
              <div className="max-w-sm">
                <div className="mb-6">
                  <NavbarLogo />
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Modern management software for PGs, colives, hostels, and rental properties. Simple,
                  practical, and easy to use.
                </p>
                <p className="mt-4 text-xs text-muted-foreground">
                  Data stored in India &middot; Supabase (Mumbai region)
                </p>
              </div>

              <div className="grid gap-10 sm:grid-cols-2">
                <div className="space-y-4">
                  <h4 className="text-sm font-semibold text-foreground">Contact</h4>
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <p>3/45 Vikrant Khand, Gomtinagar, Lucknow, Uttar Pradesh, India</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 shrink-0 text-primary" />
                      <Link href="tel:+917081335246" className="transition-colors hover:text-foreground">
                        +91 70813 35246
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-semibold text-foreground">Legal</h4>
                  <LegalPolicyLauncher />
                </div>
              </div>
            </div>

            <Separator className="my-10" />

            <div className="flex flex-col items-center justify-between gap-4 text-xs text-muted-foreground sm:flex-row">
              <span>&copy; {new Date().getFullYear()} NestDesk. All rights reserved.</span>
              <span className="flex items-center gap-1.5">
                <Globe className="h-3 w-3" /> Made in India
              </span>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
