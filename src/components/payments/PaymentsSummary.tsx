import { ValueInfo } from "../ui/value-info";
import { Metric } from "../ui/motion";
import { CircleAlert, WalletCards } from "lucide-react";

export type PaymentSummaryData = {
  paidAmount: number;
  paidCount: number;
  disputedAmount: number;
  disputedCount: number;
  byMethod: Record<string, { label: string; count: number; amount: number }>;
};

export function PaymentsSummary({
  summary,
  formatAmount,
}: {
  summary: PaymentSummaryData;
  formatAmount: (amount: number) => string;
}) {
  const methods = Object.values(summary.byMethod).sort((a, b) => b.amount - a.amount);
  const metrics = [
    {
      label: "Confirmed collections",
      detail: "Paid records in the selected period, excluding disputed payments.",
      amount: summary.paidAmount,
      count: summary.paidCount,
      singular: "paid record",
      plural: "paid records",
      icon: WalletCards,
      accent: "bg-success/15 text-success",
    },
    {
      label: "Disputed amount",
      detail: "Payments marked as disputed in the selected period.",
      amount: summary.disputedAmount,
      count: summary.disputedCount,
      singular: "disputed record",
      plural: "disputed records",
      icon: CircleAlert,
      accent: "bg-destructive/10 text-destructive",
    },
  ];

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-2.5">
        {metrics.map(({ label, amount, count, singular, plural, icon: Icon, accent, detail }) => (
          <div key={label} className="min-w-0 rounded-2xl border bg-card p-3.5 shadow-soft sm:p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm">
              <span className={`hidden size-7 shrink-0 place-items-center rounded-lg sm:grid ${accent}`}>
                <Icon aria-hidden="true" className="size-4" />
              </span>
              {label}
            </dt>
            <dd className="mt-1 break-words text-lg font-semibold tracking-tight tabular-nums sm:text-2xl">
              <ValueInfo label={label} detail={detail}>
                <Metric value={formatAmount(amount)} />
              </ValueInfo>
            </dd>
            <dd className="text-xs text-muted-foreground">
              {count} {count === 1 ? singular : plural}
            </dd>
          </div>
        ))}
      </dl>

      <section
        aria-labelledby="payment-methods"
        className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
      >
        <h3 id="payment-methods" className="font-semibold">
          Confirmed collections by method
        </h3>
        {methods.length ? (
          <ul role="list" className="mt-4 divide-y">
            {methods.map(({ label, count, amount }) => (
              <li key={label} className="space-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <div>
                    <span className="text-sm font-medium">{label}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {count} {count === 1 ? "payment" : "payments"}
                    </span>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">{formatAmount(amount)}</span>
                </div>
                <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${summary.paidAmount > 0 ? Math.max(0, Math.min(100, (amount / summary.paidAmount) * 100)) : 0}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No confirmed payments in this date range.</p>
        )}
      </section>
    </div>
  );
}
