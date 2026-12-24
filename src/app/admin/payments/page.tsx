import Link from "next/link";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { Heading, Metric, Unavailable } from "../../../components/admin/AdminUI";
import { requireAdminPage } from "../../../lib/admin/access";
import { loadActiveDues, loadAdminRent } from "../../../lib/admin/billing";
import { formatDateInIndia } from "../../../lib/date";
import { formatPlanAmount } from "../../../lib/subscriptions";
import { createAdminClient } from "../../../lib/supabase/admin";
import { readCountedPage } from "../../../lib/supabase/read-all-pages";
import {
  ReceiptFilter,
  ReportError,
  ReportTable,
  reportOptions,
  type BillingQuery,
} from "../subscriptions/ReportControls";

export const dynamic = "force-dynamic";
const path = "/admin/payments";
const views = {
  receipts: {
    label: "Rent recorded",
    help: "Sum of paid property receipts by paid-on date, including advances and payments for earlier months. Never NestDesk income.",
  },
  dues: {
    label: "Unpaid rent today",
    help: "Prorated rent through today from the first uncovered day for active stays, including those with no payment row. This is a coverage estimate, not a count of overdue invoices.",
  },
  disputes: {
    label: "Open disputes",
    help: "All rent receipts still marked disputed, regardless of payment date. Disputed payments do not count as paid coverage.",
  },
  history: {
    label: "All records",
    help: "All property payment records across every date and status. A recorded status does not measure a resident’s total accrued balance.",
  },
  focus: {
    label: "Payment details",
    help: "A single payment or stay history across all dates. The cards above remain portfolio-wide.",
  },
};
const methods: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank transfer",
  razorpay: "Razorpay",
  other: "Other",
  unknown: "Not specified",
};

type Report = NonNullable<ReturnType<typeof reportOptions>>;
type Property = { name: string; owner_id: string; owners: { full_name: string } | null };
type Receipt = {
  id: string;
  amount: number;
  method: string | null;
  status: string;
  paid_on: string;
  receipt_number: string | null;
  billing_start: string | null;
  billing_end: string | null;
  hostel_id: string;
  tenant_id: string;
  hostels: Property | null;
  tenants: { full_name: string; deleted_at: string | null } | null;
};
type StayName = { id: string; full_name: string; hostels: Property | null };

async function loadRows(
  admin: ReturnType<typeof createAdminClient>,
  report: Report,
  balances: Awaited<ReturnType<typeof loadActiveDues>> | null,
  method?: string,
) {
  const { view, start, end, focus, key, size } = report;
  if (view === "dues") {
    if (!balances) return null;
    const total = balances.dues.length;
    const page = Math.min(report.page, Math.max(1, Math.ceil(total / size)));
    const selected = balances.dues.slice((page - 1) * size, page * size);
    const { data, error } = selected.length
      ? await admin
          .from("tenants")
          .select("id, full_name, hostels(name, owner_id, owners(full_name))")
          .in(
            "id",
            selected.map((row) => row.id),
          )
          .is("deleted_at", null)
          .overrideTypes<StayName[], { merge: false }>()
      : { data: [], error: null };
    if (error) return null;
    const names = new Map(data?.map((row) => [row.id, row]));
    return {
      page,
      total,
      rows: selected.map(({ id, hostel_id, from, amount }) => ({
        id,
        tenant: id,
        property: hostel_id,
        name: names.get(id)?.full_name,
        building: names.get(id)?.hostels,
        amount,
        from,
        through: report.today,
        payment: null,
      })),
    };
  }

  const receipts = admin
    .from("payments")
    .select(
      "id, tenant_id, hostel_id, amount, method, status, receipt_number, paid_on, billing_start, billing_end, tenants(full_name, deleted_at), hostels(name, owner_id, owners(full_name))",
      { count: "exact" },
    )
    .order("paid_on", { ascending: false })
    .order("id");
  if (view === "receipts") {
    receipts.eq("status", "paid").gte("paid_on", start).lte("paid_on", end);
    if (method === "unknown") receipts.is("method", null);
    else if (method) receipts.eq("method", method);
  } else if (view === "disputes") {
    receipts.eq("status", "disputed");
  } else if (focus) {
    receipts.eq(key === "payment" ? "id" : "tenant_id", focus);
  }
  const fetchPage = (page: number) =>
    readCountedPage(
      (from, to) => receipts.range(from, to).overrideTypes<Receipt[], { merge: false }>(),
      (page - 1) * size,
      size,
    );
  const requested = await fetchPage(report.page);
  const page = Math.min(report.page, Math.max(1, Math.ceil(requested.total / size)));
  const { rows, total } = page === report.page ? requested : await fetchPage(page);
  return {
    page,
    total,
    rows: rows.map((payment) => ({
      id: payment.id,
      tenant: payment.tenant_id,
      property: payment.hostel_id,
      name: payment.tenants?.deleted_at ? null : payment.tenants?.full_name,
      building: payment.hostels,
      amount: payment.amount,
      from: payment.billing_start,
      through: payment.billing_end,
      payment,
    })),
  };
}

export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<BillingQuery> }) {
  const { permissions } = await requireAdminPage("operations");
  const query = await searchParams;
  const report = reportOptions(query, path, views, ["payment", "tenant"]);
  if (!report) return <ReportError path={path} invalid />;
  const { start, end, today, period, view, href } = report;
  const method =
    view === "receipts" &&
    typeof query.method === "string" &&
    Object.prototype.hasOwnProperty.call(methods, query.method)
      ? query.method
      : undefined;
  const admin = createAdminClient();
  const [rent, balances] = await Promise.all([
    loadAdminRent(admin, start, end).catch(() => null),
    loadActiveDues(admin, today).catch(() => null),
  ]);
  const records = await loadRows(admin, report, balances, method).catch(() => null);
  const dues = view === "dues";
  const canOpen = permissions.includes("customers");
  const link = (href: string, label: string) =>
    canOpen ? (
      <Link href={href} prefetch={false} className="font-medium text-primary hover:underline">
        {label}
      </Link>
    ) : (
      label
    );

  return (
    <div className="space-y-5">
      <Heading
        title="Rent & receipts"
        description="Customer property activity only. These amounts belong to owners, not NestDesk."
        help="Payment date, billing coverage and today’s unpaid rent answer different questions. For a disagreement, open the receipt, compare its coverage with the stay and ask the owner to verify any missing payment."
      />
      <ReceiptFilter
        report={report}
        help="Select the inclusive dates on which rent was paid. Applying opens paid receipts. Current balances, disputes and history are not restricted to this period."
      />
      <div className="admin-stats grid gap-3 sm:grid-cols-3">
        <Metric
          {...views.receipts}
          href={href("receipts")}
          value={rent ? formatPlanAmount(Math.round(rent.rentRupees * 100)) : null}
          detail={rent ? `${rent.receiptCount} receipts · ${period}` : "Unavailable"}
          accent={view === "receipts"}
        />
        <Metric
          {...views.dues}
          href={href("dues")}
          value={balances ? formatPlanAmount(Math.round(balances.total * 100)) : null}
          detail={
            balances
              ? `${balances.dues.length} active stays · ${formatDateInIndia(today)}`
              : "Coverage unavailable"
          }
          accent={dues}
        />
        <Metric
          {...views.disputes}
          href={href("disputes")}
          value={rent?.disputeCount}
          detail={rent ? "All dates · Needs owner review" : "Unavailable"}
          accent={view === "disputes"}
        />
      </div>
      {(!rent || !balances) && (
        <Unavailable>Some totals could not be verified. Missing values are not zero.</Unavailable>
      )}
      {!!balances?.incomplete && (
        <Unavailable>
          {balances.incomplete} active stays with missing dates or non-positive rent are excluded from
          calculated dues.
        </Unavailable>
      )}
      {records ? (
        <ReportTable
          report={report}
          total={records.total}
          page={records.page}
          filters={method ? { method } : undefined}
          columns={[
            [
              "Tenant",
              "Open the associated stay to compare its paid-through date, monthly rent and move-in date.",
            ],
            [
              "Property",
              "Open the property or its owner. A payment’s property is recorded separately from the current stay.",
            ],
            [
              dues ? "Unpaid rent" : "Amount",
              dues
                ? views.dues.help
                : "The amount entered by the property. Only paid rows count as rent received.",
            ],
            [
              dues ? "Uncovered dates" : "Billing coverage",
              dues
                ? "From the day after the latest paid-through date, or the rent start date if no paid coverage exists, through today."
                : "The dates the receipt pays for, which may differ from the calendar month it was paid.",
            ],
            [
              dues ? "History" : "Receipt",
              dues
                ? "View all payment records for this tenant, regardless of date and status."
                : "Open the receipt to check the recorded method, amount, payment date and coverage.",
            ],
          ]}
          rows={records.rows.map(
            ({ id, name, tenant, property, building, amount, from, through, payment }) => ({
              id,
              cells: [
                name ? link("/admin/tenants/" + tenant, name) : "Stay unavailable",
                <div key="property">
                  {link("/admin/properties/" + property, building?.name || property.slice(0, 8))}
                  {building?.owners && (
                    <div className="mt-1 text-xs">
                      {link("/admin/owners/" + building.owner_id, building.owners.full_name)}
                    </div>
                  )}
                </div>,
                <div key="amount" className="tabular-nums">
                  <strong>{formatPlanAmount(Math.round(Number(amount) * 100))}</strong>
                  {payment && (
                    <div className="mt-1 text-xs capitalize text-muted-foreground">
                      {payment.status} · {methods[payment.method || "unknown"]}
                    </div>
                  )}
                </div>,
                <div key="coverage" className="text-xs text-muted-foreground">
                  {from || through ? (
                    <>
                      {formatDateInIndia(from)}
                      <br />
                      to {formatDateInIndia(through)}
                    </>
                  ) : (
                    "Not recorded"
                  )}
                </div>,
                payment ? (
                  <div key="receipt" className="break-all text-xs">
                    <Link href={path + "?payment=" + id} className="font-medium text-primary hover:underline">
                      {payment.receipt_number || id}
                    </Link>
                    <div className="mt-1 text-muted-foreground">{formatDateInIndia(payment.paid_on)}</div>
                  </div>
                ) : (
                  <Link
                    key="history"
                    className="text-xs font-medium text-primary"
                    href={path + "?tenant=" + tenant}
                  >
                    View records →
                  </Link>
                ),
              ],
            }),
          )}
        >
          {view === "receipts" && rent && (
            <div className="flex flex-wrap items-center gap-3 px-5 pb-4 text-xs">
              <span>
                Payment method{" "}
                <AdminInfo
                  label="Payment method"
                  text="Filter the list by recorded method. Counts cover all paid receipts in the period; the summary still includes every method."
                />
              </span>
              <Link href={href("receipts")} className="font-medium text-primary">
                All ({rent.receiptCount})
              </Link>
              {Array.from(rent.methods).map(([key, count]) => (
                <Link
                  key={key}
                  href={href("receipts", { method: key })}
                  className="text-primary hover:underline aria-[current=page]:font-bold"
                  aria-current={method === key ? "page" : undefined}
                >
                  {methods[key] || key} ({count})
                </Link>
              ))}
            </div>
          )}
        </ReportTable>
      ) : (
        <ReportError path={href(view)} />
      )}
    </div>
  );
}
