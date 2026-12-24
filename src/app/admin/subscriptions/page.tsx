import Link from "next/link";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { Heading, Metric, Unavailable } from "../../../components/admin/AdminUI";
import { requireAdminPage } from "../../../lib/admin/access";
import { loadAdminBilling } from "../../../lib/admin/billing";
import { formatDateInIndia, formatDateTimeInIndia } from "../../../lib/date";
import { formatPlanAmount, OWNER_PLANS } from "../../../lib/subscriptions";
import { createAdminClient } from "../../../lib/supabase/admin";
import { ReceiptFilter, ReportError, ReportTable, reportOptions, type BillingQuery } from "./ReportControls";

export const dynamic = "force-dynamic";
const path = "/admin/subscriptions";
const views = {
  receipts: {
    label: "Matched receipts",
    help: "Positive paid orders linked to exactly one matching term by payment ID, owner and plan. Uses the order creation date, not capture or bank settlement. Excludes credits and unresolved payments.",
  },
  review: {
    label: "Payment review",
    help: "Captured payments flagged for review during settlement that still lack a paid order. Confirm activation or refund status before any new charge.",
  },
  paying: {
    label: "Cash-paying owners",
    help: "One current active non-free term per owner with verified positive cash. Includes mixed funding. Excludes grace, credit-only and unmatched terms.",
  },
  renewals: {
    label: "Renewals due",
    help: "Current cash-backed terms ending within seven days with no confirmed future term. These are not guaranteed receipts.",
  },
  credits: {
    label: "Credit only",
    help: "Current terms matched to zero-cash purchases by owner, plan and exact settlement timestamp. These owners have access but added no new cash.",
  },
  unmatched: {
    label: "Unmatched orders",
    help: "Paid orders that cannot be uniquely matched, or payment references without a confirmed paid status or review flag. Do not count as matched revenue.",
  },
  terms: {
    label: "Term history",
    help: "Every recorded subscription term, including grace, expired and cancelled records. Replacing a term can expire it without losing the owner.",
  },
  orders: {
    label: "All orders",
    help: "All checkout attempts across all dates, including created, cancelled and failed orders. The order amount is not necessarily cash collected.",
  },
  focus: {
    label: "Order details",
    help: "Exact order or account history across all dates. Use the report tabs to return to company-wide records.",
  },
};

export default async function AdminSubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<BillingQuery>;
}) {
  const { permissions } = await requireAdminPage("billing");
  const query = await searchParams;
  const report = reportOptions(query, path, views, ["order", "owner"]);
  if (!report) return <ReportError path={path} invalid />;
  const { start, end, period, view, href, size, focus, key } = report;
  const admin = createAdminClient();
  const data = await loadAdminBilling(admin, start, end).catch(() => null);
  if (!data) return <ReportError path={href(view)} />;

  const plan = OWNER_PLANS.find((p) => p === query.plan);
  const source =
    view === "terms"
      ? data.terms.filter((t) => !plan || t.plan === plan)
      : view === "renewals"
        ? data.renewals
        : view === "paying"
          ? data.paying.filter((t) => !plan || t.plan === plan)
          : view === "credits"
            ? data.credits
            : view === "review"
              ? data.review
              : view === "unmatched"
                ? data.unmatched
                : view === "orders"
                  ? data.orders
                  : view === "focus"
                    ? data.orders.filter((o) => (key === "order" ? o.id : o.owner_id) === focus)
                    : data.receipts;
  const page = Math.min(report.page, Math.max(1, Math.ceil(source.length / size)));
  const visible = source.slice((page - 1) * size, page * size).map((row) => {
    if ("starts_at" in row)
      return { id: row.id, term: row, order: data.orderForTerm.get(row.id), owner: row.owner_id };
    return { id: row.id, term: data.termForOrder.get(row.id), order: row, owner: row.owner_id };
  });
  const owners = [...new Set(visible.map((row) => row.owner))];
  const orderIds = visible.flatMap((row) => (row.order ? [row.order.id] : []));
  const [accounts, references] = await Promise.all([
    owners.length ? admin.from("owners").select("id, full_name").in("id", owners) : null,
    orderIds.length
      ? admin
          .from("payment_orders")
          .select(
            "id, receipt, razorpay_order_id, label:notes->>purchased_plan_name, promo:notes->>welcome_credit_paise, cycle:notes->>billing_cycle",
          )
          .in("id", orderIds)
      : null,
  ]);
  const names = new Map(accounts?.data?.map((owner) => [owner.id, owner.full_name]));
  const refs = new Map(references?.data?.map((order) => [order.id, order]));
  const now = Date.now();

  return (
    <div className="space-y-5">
      <Heading
        title="Subscription billing"
        description="NestDesk orders, funding and access. Property rent is reported separately."
        help="Receipt totals are grouped by the date a paid order was created. The other views show current state or all history. No refunds, gateway fees or taxes are subtracted."
      >
        <div className="flex gap-4 text-sm font-medium text-primary">
          {permissions.includes("plans") && <Link href="/admin/planner">Custom plans →</Link>}
          {permissions.includes("credits") && <Link href="/admin/credits">Credits →</Link>}
        </div>
      </Heading>
      <ReceiptFilter
        report={report}
        help="Select both dates in Indian time. Applying opens matched receipts by order creation date; it does not change the current renewal, funding or exception populations."
      />
      <div className="admin-stats grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric
          {...views.receipts}
          href={href("receipts")}
          value={formatPlanAmount(data.receiptsPaise)}
          detail={`${data.receiptCount} orders · ${period}`}
          accent={view === "receipts"}
        />
        <Metric
          {...views.paying}
          href={href("paying")}
          value={data.payingOwners}
          detail={`${data.creditOnlyOwners} additional on credit`}
          accent={view === "paying"}
        />
        <Metric
          {...views.renewals}
          href={href("renewals")}
          value={data.renewalsDue}
          detail="Next 7 days · Cash-backed"
          accent={view === "renewals"}
        />
        <Metric
          {...views.review}
          href={href("review")}
          value={data.reviewCount}
          detail="Captured · Activation pending"
          accent={view === "review"}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
        <span>
          All-time matched cash{" "}
          <strong className="text-foreground">{formatPlanAmount(data.allReceiptsPaise)}</strong>
          <AdminInfo
            label="All-time matched cash"
            text="Gross value of paid orders matched to a single term, regardless of when they were created. Not net revenue or a bank settlement."
          />
        </span>
        <Link className="font-medium text-primary hover:underline" href={href("credits")}>
          {data.creditOnlyOwners} credit-only owners →
        </Link>
        <Link className="font-medium text-primary hover:underline" href={href("unmatched")}>
          {data.unmatched.length} unmatched orders →
        </Link>
        <span>
          {data.current.length - data.payingOwners - data.creditOnlyOwners} current in grace or without a
          verified funding link
        </span>
      </div>
      {view === "review" && (
        <Unavailable>
          Verify the payment, quoted credit and plan history. Do not request a second charge while an
          activation is under review.
        </Unavailable>
      )}
      {(accounts?.error || references?.error) && (
        <Unavailable>
          Some owner names or order references are unavailable. Matching totals are unaffected.
        </Unavailable>
      )}
      <ReportTable
        report={report}
        total={source.length}
        page={page}
        filters={(view === "terms" || view === "paying") && plan ? { plan } : undefined}
        columns={[
          [
            "Account",
            "Select an owner to open their profile or billing history, depending on your permissions.",
          ],
          [
            "Order",
            "Order creation time in India and the linked payment ID. Open the order for gateway references and credit details.",
          ],
          [
            "Order amount",
            "Cash requested after credits, not the plan’s list price. Only matched, paid orders contribute to matched receipts.",
          ],
          [
            "Access term",
            "Start and end of this purchase, never the latest unrelated term. A missing link is not proof that the owner has no current plan.",
          ],
          [
            "Status",
            "The order and the historical subscription are separate. Expired may mean replaced by a newer term.",
          ],
        ]}
        rows={visible.map(({ id, term, order, owner }) => {
          const ref = order && refs.get(order.id);
          const credit = Number(order?.applied ?? order?.previousCredit ?? 0);
          const termStatus =
            term &&
            (["active", "grace_period"].includes(term.status) &&
            term.ends_at &&
            Date.parse(term.ends_at) <= now
              ? "expired"
              : Date.parse(term.starts_at) > now
                ? "scheduled"
                : term.status.replaceAll("_", " "));
          return {
            id,
            cells: [
              <div key="owner">
                <Link
                  className="font-medium text-primary hover:underline"
                  href={
                    permissions.includes("customers") ? "/admin/owners/" + owner : path + "?owner=" + owner
                  }
                >
                  {names.get(owner) || owner.slice(0, 8)}
                </Link>
                <div className="mt-1 text-xs capitalize text-muted-foreground">
                  {ref?.label || term?.plan || order?.plan} {ref?.cycle}
                </div>
                {order &&
                  permissions.includes("inbox") &&
                  (focus || view === "review" || view === "unmatched") && (
                    <Link
                      href={`/admin/inbox?new=1&team=finance&owner=${owner}&order=${order.id}`}
                      className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
                    >
                      Open finance case →
                    </Link>
                  )}
              </div>,
              order ? (
                <div key="order" className="space-y-1 break-all text-xs">
                  <Link
                    href={path + "?order=" + order.id}
                    className="font-medium text-primary hover:underline"
                  >
                    {formatDateTimeInIndia(order.created_at)}
                  </Link>
                  <div className="text-muted-foreground">
                    {order.razorpay_payment_id || ref?.receipt || order.id}
                  </div>
                  {focus && (
                    <>
                      <div>Order: {ref?.razorpay_order_id ?? order.id}</div>
                      <div>Receipt: {ref?.receipt ?? "Unavailable"}</div>
                    </>
                  )}
                </div>
              ) : (
                "Unmatched"
              ),
              order ? (
                <div key="amount" className="tabular-nums">
                  <strong>{formatPlanAmount(order.amount_paise)}</strong>
                  {credit > 0 && (
                    <div className="mt-1 text-xs text-muted-foreground">
                      + {formatPlanAmount(credit)} credit
                    </div>
                  )}
                  {focus && Number(ref?.promo) > 0 && (
                    <div className="text-xs text-muted-foreground">
                      Includes {formatPlanAmount(Number(ref?.promo))} welcome credit
                    </div>
                  )}
                </div>
              ) : (
                "—"
              ),
              term ? (
                <div key="term" className="text-xs">
                  {formatDateInIndia(term.starts_at)}
                  <div className="mt-1 text-muted-foreground">
                    {term.ends_at ? "To " + formatDateInIndia(term.ends_at) : "No end date"}
                  </div>
                </div>
              ) : (
                "Not linked"
              ),
              <div key="status" className="space-y-1 text-xs capitalize">
                {order && (
                  <div
                    className={
                      order.review === "true" && order.status !== "paid"
                        ? "font-medium text-destructive"
                        : undefined
                    }
                  >
                    {order.review === "true" && order.status !== "paid"
                      ? "Needs review"
                      : "Order: " + order.status}
                  </div>
                )}
                {term && <div className="text-muted-foreground">Term: {termStatus}</div>}
              </div>,
            ],
          };
        })}
      >
        {(view === "terms" || view === "paying") && (
          <div className="flex flex-wrap items-center gap-3 px-5 pb-4 text-xs">
            <AdminInfo
              label="Plan filter"
              text={
                view === "terms"
                  ? "All lifecycle records by purchased plan, not unique owners."
                  : "One current cash-backed term per owner. Credit-only terms are separate."
              }
            />
            <Link href={href(view)}>All plans</Link>
            {OWNER_PLANS.filter((p) => view === "terms" || p !== "free").map((p) => (
              <Link
                key={p}
                href={href(view, { plan: p })}
                className="capitalize text-primary hover:underline aria-[current=page]:font-bold"
                aria-current={plan === p ? "page" : undefined}
              >
                {p} ({data[view].filter((t) => t.plan === p).length})
              </Link>
            ))}
          </div>
        )}
      </ReportTable>
    </div>
  );
}
