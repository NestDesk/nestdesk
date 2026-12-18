import { WalletCards } from "lucide-react";
import { ProgressLine } from "../layout/OverviewMetrics";

export type PaymentSummaryData = {
  paidAmount: number;
  paidCount: number;
  disputedAmount: number;
  disputedCount: number;
  byMethod: Record<string, { label: string; count: number; amount: number }>;
};

export function PaymentsSummary({ summary, formatAmount }: {
  summary: PaymentSummaryData;
  formatAmount: (amount: number) => string;
}) {
  const methods = Object.values(summary.byMethod).sort((a, b) => b.amount - a.amount);
  return (
    <div className="payment-summary">
      <dl className="payment-metrics" aria-label="Payments by status">
        <div>
          <dt>Collected · {summary.paidCount} paid</dt>
          <dd className="text-success">{formatAmount(summary.paidAmount)}</dd>
        </div>
        <div>
          <dt>Disputed · {summary.disputedCount}</dt>
          <dd className={summary.disputedCount ? "text-destructive" : undefined}>
            {formatAmount(summary.disputedAmount)}
          </dd>
        </div>
      </dl>
      <section className="payment-sheet" aria-labelledby="payment-methods">
        <header className="sheet-heading">
          <h3 id="payment-methods"><WalletCards aria-hidden="true" /> Collections by method</h3>
        </header>
        {methods.length ? (
          <table>
            <thead>
              <tr>
                <th scope="col">Method</th>
                <th scope="col" className="text-right">Payments</th>
                <th scope="col" className="text-right">Share</th>
                <th scope="col" className="text-right">Collected</th>
              </tr>
            </thead>
            <tbody>
              {methods.map(({ label, count, amount }) => {
                const share = summary.paidAmount ? 100 * amount / summary.paidAmount : 0;
                return (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td className="text-right">{count}</td>
                    <td>
                      <div className="method-share"><ProgressLine value={share} />{Math.round(share)}%</div>
                    </td>
                    <td className="text-right font-semibold">{formatAmount(amount)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="p-5 text-center text-sm text-muted-foreground">No confirmed payments in this date range.</p>
        )}
      </section>
    </div>
  );
}
