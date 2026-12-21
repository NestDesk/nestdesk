import Link from "next/link";
import { LandingNavbar } from "../../components/layout/LandingNavbar";
import { MarketingBreadcrumb } from "../../components/layout/MarketingBreadcrumb";
import { MarketingFooter } from "../../components/layout/MarketingFooter";
import { PricingSection } from "../../components/layout/PricingSection";
import { publicPageMetadata } from "../../lib/seo";
import { getAuthenticatedUser } from "../../lib/supabase/server";

export const metadata = publicPageMetadata(
  "/pricing",
  "PG & Hostel Management Software Pricing in India",
  "Compare NestDesk’s free, monthly and yearly plans for PGs and hostels in India. See prices in rupees, active tenant limits and features for each plan.",
);

export default async function PricingPage() {
  const user = await getAuthenticatedUser();

  return (
    <div className="landing min-h-dvh">
      <LandingNavbar activeHref="/pricing" />
      <main>
        <header className="mx-auto max-w-[var(--public-width)] px-[var(--gutter)] pt-6">
          <MarketingBreadcrumb path="/pricing" label="Pricing" />
          <div className="mx-auto max-w-3xl pt-8 text-center sm:pt-12">
            <h1 className="text-balance text-4xl font-semibold leading-tight tracking-[-.055em] sm:text-5xl lg:text-6xl">
              Pricing for <span className="text-primary">PGs and hostels</span>
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-balance leading-relaxed text-muted-foreground sm:text-lg">
              Start free with tenant records, KYC and rent receipts. Every paid plan
              adds occupancy tracking, expenses, Food/Mess and reports.
            </p>
          </div>
        </header>

        <PricingSection standalone userId={user?.id} />

        <section aria-labelledby="plan-guide" className="border-t bg-card">
          <div className="mx-auto grid max-w-7xl gap-7 md:grid-cols-[2fr_3fr] md:gap-16">
            <h2 id="plan-guide">Which plan fits your property?</h2>
            <dl className="divide-y text-sm leading-relaxed text-muted-foreground sm:text-base [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_dt]:mb-1 [&_dt]:font-semibold [&_dt]:text-foreground">
              <div className="pb-5">
                <dt>How do I count tenants across multiple properties?</dt>
                <dd>
                  Add the active tenants at all your properties. For example, a PG with 30
                  tenants and a hostel with 45 need a plan that covers at least two properties
                  and 75 active tenants. Vacant beds don’t count.
                </dd>
              </div>
              <div className="py-5">
                <dt>Can I use welcome credit on a yearly plan?</dt>
                <dd>
                  No. The <Link href="/help?role=owner&guide=welcome-credit">new owner welcome credit</Link>{" "}
                  applies once to the first month of Starter, Micro or Pro with monthly billing.
                  Yearly and custom plans don’t qualify.
                </dd>
              </div>
              <div className="py-5">
                <dt>When should I move from free to paid?</dt>
                <dd>
                  Free covers <Link href="/features/tenant-management">tenant profiles</Link>,
                  KYC and <Link href="/features/rent-tracking">rent receipts</Link> within its
                  limits. Choose a paid plan if you need more capacity,{" "}
                  <Link href="/features/room-occupancy">bed availability</Link>,{" "}
                  <Link href="/features/food-mess-management">mess management</Link> or{" "}
                  <Link href="/features/whatsapp-rent-reminders">WhatsApp rent reminders</Link>.
                </dd>
              </div>
              <div className="pt-5">
                <dt>What does the yearly price include?</dt>
                <dd>
                  Select Yearly to see the full amount due for a year and its monthly
                  equivalent. The property and tenant limits stay the same for both billing cycles.
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
