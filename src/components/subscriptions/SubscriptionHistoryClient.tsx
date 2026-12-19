"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown, Download, ReceiptText, Wallet } from "lucide-react";
import { Button } from "../ui/button";
import { formatDateInIndia } from "../../lib/date";
import { formatPlanAmount, formatPlanLabel, type OwnerPlan } from "../../lib/subscriptions";
import { buildSubscriptionInvoice, printInvoice } from "../../lib/invoice";

type SubscriptionEntry = {
  id: string;
  plan: OwnerPlan;
  status: string;
  starts_at: string;
  ends_at: string | null;
  razorpay_sub_id: string | null;
  created_at: string;
};

type PaymentOrderEntry = {
  id: string;
  plan: OwnerPlan;
  status: string;
  amount_paise: number;
  receipt: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  notes: {
    billing_cycle?: string;
    purchased_plan_name?: string | null;
    proration_credit_paise?: number;
    credit_used_paise?: number;
    unused_credit_paise_after?: number;
  } | null;
  created_at: string;
  updated_at: string;
};

type CreditTransactionEntry = {
  id: string;
  event_type: "admin_credit_added" | "credit_used" | "downgrade_credit_added";
  amount_paise: number;
  balance_before: number;
  balance_after: number;
  note: string | null;
  payment_order_id: string | null;
  created_at: string;
};

type SubscriptionHistoryClientProps = {
  subscriptionHistory: SubscriptionEntry[];
  paymentHistory: PaymentOrderEntry[];
  creditHistory: CreditTransactionEntry[];
};

function PaymentRow({ order }: { order: PaymentOrderEntry }) {
  const creditOnly = order.amount_paise === 0;
  const notes = order.notes;
  const plan = notes?.purchased_plan_name?.trim() || formatPlanLabel(order.plan);
  return (
    <div className="billing-record">
      <ReceiptText aria-hidden="true" />
      <details>
        <summary>
          <strong>{plan} · {notes?.billing_cycle === "yearly" ? "Yearly" : "Monthly"} <ChevronDown /></strong>
          <span>{formatDateInIndia(order.updated_at || order.created_at)} · {creditOnly ? "Credit only" : "Paid"}</span>
        </summary>
        <div>
          <p>Order ID: {order.razorpay_order_id}</p>
          {order.razorpay_payment_id && <p>Payment ID: {order.razorpay_payment_id}</p>}
          <p>Receipt: {order.receipt}</p>
          <p>Created: {formatDateInIndia(order.created_at)}</p>
          {!!notes?.proration_credit_paise && <p>Unused time: {formatPlanAmount(notes.proration_credit_paise)}</p>}
          {!!notes?.credit_used_paise && <p>Credit used: {formatPlanAmount(notes.credit_used_paise)}</p>}
          {notes?.unused_credit_paise_after != null && <p>Credit balance after: {formatPlanAmount(notes.unused_credit_paise_after)}</p>}
        </div>
      </details>
      <strong>{formatPlanAmount(order.amount_paise)}</strong>
      {order.amount_paise > 0 && (
        <Button variant="outline" size="sm" onClick={() => printInvoice(buildSubscriptionInvoice(order))}>
          <Download /> Download invoice
        </Button>
      )}
    </div>
  );
}

function CreditRow({ transaction }: { transaction: CreditTransactionEntry }) {
  const used = transaction.event_type === "credit_used";
  const label = used ? "Credits used" : transaction.event_type === "admin_credit_added"
    ? "Credits added" : "Downgrade credit added";
  return (
    <div className="billing-record">
      <Wallet aria-hidden="true" />
      <details>
        <summary>
          <strong>{label} <ChevronDown /></strong>
          <span>{formatDateInIndia(transaction.created_at)}</span>
        </summary>
        <div>
          <p>Balance before: {formatPlanAmount(transaction.balance_before)}</p>
          <p>Balance after: {formatPlanAmount(transaction.balance_after)}</p>
          {transaction.note && <p>{transaction.note}</p>}
          {transaction.payment_order_id && <p>Payment order: {transaction.payment_order_id}</p>}
        </div>
      </details>
      <strong>{used ? "−" : "+"}{formatPlanAmount(Math.abs(transaction.amount_paise))}</strong>
    </div>
  );
}

export function SubscriptionHistoryClient({
  subscriptionHistory, paymentHistory, creditHistory,
}: SubscriptionHistoryClientProps) {
  const [showPlans, setShowPlans] = useState(false);
  const transactionHistory = [
    ...paymentHistory.filter((order) => order.status === "paid").map((order) => ({
      type: "payment" as const,
      created_at: order.created_at,
      order,
    })),
    ...creditHistory.map((transaction) => ({
      type: "credit" as const,
      created_at: transaction.created_at,
      transaction,
    })),
  ].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );

  return (
    <section className="billing-panel" id="billing-history" tabIndex={-1} aria-labelledby="billing-heading">
      <div className="billing-header">
        <h2 id="billing-heading">Billing history</h2>
        <div role="group" aria-label="History type" className="plan-cycle">
          <button aria-pressed={!showPlans} onClick={() => setShowPlans(false)}>Transactions</button>
          <button aria-pressed={showPlans} onClick={() => setShowPlans(true)}>Subscriptions</button>
        </div>
      </div>
      {showPlans ? (
        subscriptionHistory.length ? subscriptionHistory.map((entry) => (
          <div key={entry.id} className="billing-record">
            <CalendarDays aria-hidden="true" />
            <div>
              <strong>{formatPlanLabel(entry.plan)}</strong>
              <p>{formatDateInIndia(entry.starts_at)} – {entry.ends_at ? formatDateInIndia(entry.ends_at) : "No expiry"}</p>
              {entry.razorpay_sub_id && <p>{entry.razorpay_sub_id}</p>}
            </div>
            <span className="capitalize">{entry.status.replaceAll("_", " ")}</span>
          </div>
        )) : <p className="billing-empty">No subscriptions yet.</p>
      ) : transactionHistory.length ? transactionHistory.map((entry) =>
        entry.type === "payment"
          ? <PaymentRow key={entry.order.id} order={entry.order} />
          : <CreditRow key={entry.transaction.id} transaction={entry.transaction} />
      ) : (
        <p className="billing-empty">Your invoices and credit transactions will appear here.</p>
      )}
    </section>
  );
}
