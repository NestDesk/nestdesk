import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  BellRing,
  ChevronRight,
  CircleDollarSign,
  Inbox,
  Receipt,
  TrendingUp,
} from "lucide-react";
import { createAdminClient } from "../../lib/supabase/admin";
import { requireAdminPage } from "../../lib/admin/access";
import { loadOverview } from "../../lib/admin/overview";
import { formatDateTimeInIndia } from "../../lib/date";
import { rangeLabel } from "../../lib/reports/period";
import { ActivationPanel, activationHelp } from "../../components/admin/ActivationPanel";
import { Heading, Metric, panel, SectionTitle } from "../../components/admin/AdminUI";
import { AdminInfo } from "../../components/admin/AdminInfo";
import { cn } from "../../lib/utils";

export const dynamic = "force-dynamic";
const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export default async function AdminOverview({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const { role, permissions } = await requireAdminPage();
  if (role === "auditor")
    return (
      <section className={panel}>
        <SectionTitle
          title="Audit workspace"
          help="Your role can review platform activity but cannot change customer records."
        />
        <Link
          href="/admin/audit"
          className="flex items-center gap-2 px-5 pb-5 text-sm font-medium text-primary"
        >
          Review the audit trail <ArrowRight className="size-4" />
        </Link>
      </section>
    );
  const data = await loadOverview(createAdminClient(), role, (await searchParams).period);
  const { billing, rent, inventory, activation, period, range } = data;
  const finance = permissions.includes("billing"),
    sales = permissions.includes("leads"),
    ops = permissions.includes("operations");
  const dates = `&start=${period.start}&end=${period.end}`;
  const alerts = [
    {
      show: finance,
      title: "Payment needs review",
      count: billing?.reviewCount,
      href: "/admin/subscriptions?view=review",
      icon: Banknote,
      note: "Capture recorded without confirmed access",
      urgent: true,
    },
    {
      show: permissions.includes("inbox"),
      title: "Open cases",
      count: data.inbox,
      href: "/admin/inbox",
      icon: Inbox,
      note: "Claim a case or check the next step",
    },
    {
      show: ops,
      title: "Disputed rent receipts",
      count: rent?.disputeCount,
      href: "/admin/payments?view=disputes",
      icon: Receipt,
      note: "Verify the stay and billing dates",
    },
    {
      show: ops,
      title: "Reminder failures",
      count: data.failures,
      href: "/admin/health?status=failed",
      icon: BellRing,
      note: "Failed rent reminders today · IST",
    },
    {
      show: sales,
      title: "New sales enquiries",
      count: data.fresh,
      href: "/admin/leads?status=fresh",
      icon: TrendingUp,
      note: "Institution leads awaiting contact",
    },
    {
      show: finance,
      title: "Upcoming renewals",
      count: billing?.renewalsDue,
      href: "/admin/subscriptions?view=renewals",
      icon: CircleDollarSign,
      note: "Cash-backed terms ending within 7 days",
    },
  ]
    .filter((row) => row.show)
    .sort((a, b) => Number(!!b.count) - Number(!!a.count));
  return (
    <div className="space-y-5">
      <Heading
        title="Company overview"
        description={`As of ${formatDateTimeInIndia(data.asOf)} IST · ${role}`}
        help="Company receipts are payments to NestDesk. The managed portfolio below is customer activity. A dash means unavailable, not zero. Open a metric to inspect its records."
      >
        {(finance || ops) && (
          <div className="flex items-center gap-1">
            <div className="inline-flex rounded-xl border bg-card p-1">
              {(
                [
                  ["month", "This month"],
                  ["7", "7 days"],
                  ["30", "30 days"],
                ] as const
              ).map(([key, label]) => (
                <Link
                  key={key}
                  href={`/admin?period=${key}`}
                  aria-current={period.filter === key ? "true" : undefined}
                  className={cn(
                    "rounded-lg px-3 py-2 text-xs font-medium",
                    period.filter === key
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {label}
                </Link>
              ))}
            </div>
            <AdminInfo
              label="Receipt period"
              text="Filters company receipts and recorded rent through today, using India calendar dates. Account status, open issues, activation and renewals use their own labeled windows."
            />
          </div>
        )}
      </Heading>

      {(finance || sales) && (
        <div
          className={cn(
            "grid grid-cols-2 gap-3 sm:gap-4",
            finance && sales ? "xl:grid-cols-4" : finance ? "lg:grid-cols-3" : "grid-cols-1",
          )}
        >
          {finance && (
            <>
              <Metric
                label="Subscription receipts"
                accent
                value={billing && inr.format(billing.receiptsPaise / 100)}
                detail={
                  billing ? `${billing.receiptCount} paid orders · By order date` : "Billing unavailable"
                }
                help="Gross gateway payments on paid orders created in the selected period with one matching subscription term. Excludes credits and unmatched captures. This is not net revenue or bank settlement."
                href={"/admin/subscriptions?view=receipts" + dates}
              />
              <Metric
                label="Cash-paying owners"
                value={billing?.payingOwners}
                help="Distinct current owners whose effective term has a matched cash payment. A term fully funded by credits is not a cash sale."
                detail={
                  billing ? `${billing.creditOnlyOwners} other credit-only owners` : "Billing unavailable"
                }
                href="/admin/subscriptions?view=paying"
              />
            </>
          )}
          {sales && (
            <Metric
              label="7-day activation"
              value={activation?.rate != null ? activation.rate + "%" : null}
              help={activationHelp}
              detail={
                activation
                  ? `${activation.activated} of ${activation.eligible} known outcomes`
                  : "Cohort unavailable"
              }
              href="/admin/growth?stage=activated"
            />
          )}
          {finance && (
            <Metric
              label="Renewals due"
              value={billing?.renewalsDue}
              detail="Next 7 days · Cash-backed"
              href="/admin/subscriptions?view=renewals"
              help="Cash-backed terms approaching expiry. Review the account before outreach. These are opportunities, not guaranteed income."
            />
          )}
        </div>
      )}

      <div className={cn("grid gap-5", sales && "lg:grid-cols-[1.35fr_minmax(19rem,1fr)]")}>
        <section className={panel}>
          <SectionTitle
            title="Needs attention"
            help="Open the underlying records to investigate. Badges count different kinds of work and must not be added together."
          >
            {permissions.includes("inbox") && (
              <Link href="/admin/inbox?new=1" className="text-xs font-semibold text-primary">
                + New case
              </Link>
            )}
          </SectionTitle>
          {alerts.map(({ title, count, href, note, icon: Icon, urgent }) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              className="flex items-center gap-3 border-t px-4 py-3 hover:bg-accent/40 sm:px-5"
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-xl",
                  count && urgent
                    ? "bg-destructive/10 text-destructive"
                    : count
                      ? "bg-accent text-primary"
                      : "bg-muted text-muted-foreground",
                )}
              >
                <Icon className="size-[17px]" />
              </span>
              <div className="flex-1">
                <p className="text-[13px] font-semibold">{title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
              </div>
              <span className="rounded-lg bg-muted px-2 py-1 text-xs font-semibold tabular-nums">
                {count ?? "Unavailable"}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </section>
        {sales && <ActivationPanel data={activation} range={range} />}
      </div>
      {billing && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className={panel}>
            <SectionTitle
              title="Matched subscription receipts"
              help="Compares gross matched payments over the same number of calendar days. Today is partial. Each row opens the matching receipt dates in India."
            />
            <div className="space-y-4 px-5 pb-5">
              {[
                { startDate: period.start, endDate: period.end, amount: billing.receiptsPaise },
                { ...billing.prior, amount: billing.previousPaise },
              ].map(({ startDate, endDate, amount }, i) => (
                <Link
                  key={startDate}
                  prefetch={false}
                  className="block text-[13px] hover:text-primary"
                  href={`/admin/subscriptions?view=receipts&start=${startDate}&end=${endDate}`}
                >
                  <div className="mb-2 flex flex-wrap justify-between gap-1">
                    <span>{rangeLabel({ startDate, endDate })}</span>
                    <strong>{inr.format(amount / 100)}</strong>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("h-full rounded-full bg-brand", i === 1 && "opacity-50")}
                      style={{
                        width:
                          (100 * amount) / Math.max(1, billing.receiptsPaise, billing.previousPaise) + "%",
                      }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </section>
          <section className={panel}>
            <SectionTitle
              title="Paying owners by plan"
              help="Current cash-paying owners grouped by plan. Each owner appears once. Free, credit-only, grace and unmatched terms are excluded."
            >
              <Link className="text-xs font-semibold text-primary" href="/admin/credits">
                Credits →
              </Link>
            </SectionTitle>
            <div className="grid grid-cols-2 gap-2 px-5 pb-5">
              {billing.mix.map(({ plan, count }) => (
                <Link
                  key={plan}
                  prefetch={false}
                  href={`/admin/subscriptions?view=paying&plan=${plan}`}
                  className="flex flex-wrap justify-between gap-1 rounded-xl bg-muted/60 px-3 py-3 text-[13px] capitalize hover:bg-accent"
                >
                  {plan}
                  <strong>{count}</strong>
                </Link>
              ))}
            </div>
          </section>
        </div>
      )}
      {ops && (
        <section className="space-y-2">
          <div className="flex items-center gap-1">
            <h2 className="font-semibold tracking-tight">Managed portfolio</h2>
            <AdminInfo
              label="Managed portfolio"
              text="Customer operations only. Rent is collected by property owners and is not NestDesk income."
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Metric
              label="Active properties"
              value={inventory?.properties}
              detail="Current inventory"
              href="/admin/properties?status=active"
              help="Properties currently marked active, including those that have not finished configuring rooms."
            />
            <Metric
              label="Active stays"
              value={inventory?.active}
              detail={inventory ? `${inventory.pending} pending approval` : "Inventory unavailable"}
              href="/admin/tenants?status=active"
              help="Non-deleted active tenant records across all owners. A stay can be active even if not assigned to a usable bed."
            />
            <Metric
              label="Bed occupancy"
              value={
                inventory?.capacity ? Math.round((inventory.occupied / inventory.capacity) * 100) + "%" : null
              }
              detail={
                inventory
                  ? `${inventory.occupied} of ${inventory.capacity} beds · ${inventory.exceptions} uncounted stays`
                  : "Inventory unavailable"
              }
              href="/admin/properties?status=active"
              help="Active stays assigned to usable beds at active properties divided by sellable capacity. Blocked, over-capacity and unassigned stays are excluded."
            />
            <Metric
              label="Rent recorded"
              value={rent && inr.format(rent.rentRupees)}
              detail={rent ? `${rent.receiptCount} owner receipts` : "Rent unavailable"}
              href={"/admin/payments?view=receipts" + dates}
              help="Paid tenant receipts by payment date, including advances and late payments. Not a measure of how much rent was due."
            />
          </div>
        </section>
      )}
    </div>
  );
}
