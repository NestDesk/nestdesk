"use client";

import { useState } from "react";
import { ArrowLeft, CalendarDays, Search } from "lucide-react";
import { formatDateInIndia } from "../../lib/date";
import type { PaymentLedgerRow } from "../../lib/payment-ledger";
import { PaymentsHistory, paymentSorts, type PaymentRow } from "../payments/PaymentsHistory";
import { LedgerTotals, PaymentsLedger, selectLedger } from "../payments/PaymentsLedger";
import { PaymentsSummary, type PaymentSummaryData } from "../payments/PaymentsSummary";
import { PaymentsTabs, type PaymentsView } from "../payments/PaymentsTabs";
import { rupees } from "./OverviewMetrics";
import "../../app/(dashboard)/payments/payments.css";

const methods = { upi: "UPI", cash: "Cash", bank_transfer: "Bank transfer", other: "Other" };

function billingPeriod(row: PaymentRow) {
  return `${formatDateInIndia(row.billing_start)} – ${formatDateInIndia(row.billing_end)}`;
}

function summarize(payments: PaymentRow[]) {
  const summary: PaymentSummaryData = {
    paidAmount: 0, paidCount: 0, disputedAmount: 0, disputedCount: 0, byMethod: {},
  };
  for (const { status, amount, method } of payments) {
    if (status === "disputed") {
      summary.disputedCount++;
      summary.disputedAmount += amount;
      continue;
    }
    summary.paidCount++;
    summary.paidAmount += amount;
    const label = method ? methods[method] : "Not specified";
    const group = summary.byMethod[label] ??= { label, count: 0, amount: 0 };
    group.count++;
    group.amount += amount;
  }
  return summary;
}

export function PreviewPayments({ ledger, payments, period }: {
  ledger: PaymentLedgerRow[];
  payments: PaymentRow[];
  period: string;
}) {
  const [tab, setTab] = useState<PaymentsView>("ledger");
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<PaymentRow | null>(null);
  const matches = selectLedger(ledger, query, "all", "room");
  const term = query.trim().toLowerCase();
  const history = payments.filter((row) =>
    [row.tenant_name, "Room " + row.room_number, row.receipt_number].join(" ").toLowerCase().includes(term),
  );
  const placeholder = tab === "ledger" ? "Search tenant or room" : "Search payments";

  return (
    <div className="payments-workspace text-sm">
      <PaymentsTabs activeTab={tab} onTabChange={(view) => {
        setTab(view);
        setQuery("");
        setDetail(null);
      }} />
      <div className="payment-period">
        <span className="flex items-center gap-1.5 font-semibold"><CalendarDays aria-hidden="true" className="size-4" />{period}</span>
      </div>
      {["ledger", "payments", "summary"].filter((id) => id !== tab).map((id) => (
        <div key={id} hidden role="tabpanel" id={`payment-${id}-panel`} aria-labelledby={`payment-${id}-tab`} />
      ))}
      <section role="tabpanel" id={`payment-${tab}-panel`} aria-labelledby={`payment-${tab}-tab`}>
        {tab === "ledger" && <LedgerTotals totals={matches.totals} formatAmount={rupees} />}
        {tab !== "summary" && !detail && (
          <label className="preview-search text-xs">
            <Search aria-hidden="true" />
            <input type="search" aria-label={placeholder} placeholder={placeholder} value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
        )}
        {tab === "summary" ? (
          <PaymentsSummary summary={summarize(payments)} formatAmount={rupees} />
        ) : detail ? (
          <div className="payment-sheet space-y-2 p-3">
            <button type="button" className="flex items-center gap-1 text-primary" onClick={() => setDetail(null)}>
              <ArrowLeft className="size-4" /> Back to history
            </button>
            <strong className="block">{detail.tenant_name} · {rupees(detail.amount)}</strong>
            <p>{detail.hostel_name} · Room {detail.room_number}</p>
            <p>{formatDateInIndia(detail.paid_on)}{detail.method && ` · ${methods[detail.method]}`}</p>
            <p className="text-xs text-muted-foreground">Billing period: {billingPeriod(detail)}</p>
          </div>
        ) : !(tab === "ledger" ? matches.count : history.length) ? (
          <p role="status" className="py-6 text-center text-muted-foreground">No matching {tab === "ledger" ? "tenants" : "payments"}</p>
        ) : tab === "ledger" ? (
          <PaymentsLedger ledger={matches} formatAmount={rupees} />
        ) : (
          <PaymentsHistory payments={history} sort={paymentSorts[0]} formatAmount={rupees}
            formatDate={formatDateInIndia} billingPeriod={billingPeriod} onDetails={setDetail} />
        )}
      </section>
    </div>
  );
}
