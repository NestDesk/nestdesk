"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown, Download, Gift, ReceiptText, Wallet } from "lucide-react";
import { Button } from "../ui/button";
import { formatDateInIndia, formatDateTimeInIndia } from "../../lib/date";
import { formatPlanAmount, formatPlanLabel, isSubscriptionCurrent, type OwnerPlan, type SubscriptionStatus } from "../../lib/subscriptions";
import type { WelcomeCredit } from "../../lib/welcome-credit";
import { buildSubscriptionInvoice, printInvoice } from "../../lib/invoice";

type SubscriptionEntry = {
  id: string;
  plan: OwnerPlan;
  status: SubscriptionStatus;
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
    payment_review?: boolean;
    proration_credit_paise?: number;
    welcome_credit_paise?: number;
    credit_used_paise?: number;
    total_credit_applied_paise?: number;
    unused_credit_paise_after?: number;
  } | null;
  created_at: string;
  updated_at: string;
};

type CreditTransactionEntry = {
  id: string;
  event_type: "admin_credit_added" | "admin_credit_reversed" | "credit_used" | "downgrade_credit_added";
  reversal_of: string | null;
  amount_paise: number;
  balance_before: number;
  balance_after: number;
  note: string | null;
  payment_order_id: string | null;
  welcome_credit_paise: unknown;
  created_at: string;
};

type SubscriptionHistoryClientProps = {
  subscriptionHistory: SubscriptionEntry[];
  paymentHistory: PaymentOrderEntry[];
  creditHistory: CreditTransactionEntry[];
  welcomeCredit: WelcomeCredit | null;
  welcomeCreditPaise: number;
};

function PaymentRow({ order }: { order: PaymentOrderEntry }) {
  const creditOnly = order.amount_paise === 0;
  const notes = order.notes;
  const plan = notes?.purchased_plan_name?.trim() || formatPlanLabel(order.plan);
  const underReview = order.status === "created" && notes?.payment_review;
  const creditUsed = notes?.total_credit_applied_paise ?? notes?.credit_used_paise ?? 0;
  return (
    <div className="billing-record">
      <ReceiptText aria-hidden="true" />
      <details>
        <summary>
          <strong>{plan} · {notes?.billing_cycle === "yearly" ? "Yearly" : "Monthly"} <ChevronDown /></strong>
          <span>{formatDateInIndia(order.updated_at || order.created_at)} · {underReview
            ? "Payment under review. Don’t pay again; contact support with your payment ID."
            : creditOnly ? "Credit only" : "Paid"}</span>
        </summary>
        <div>
          <p>Order ID: {order.razorpay_order_id}</p>
          {order.razorpay_payment_id && <p>Payment ID: {order.razorpay_payment_id}</p>}
          <p>Receipt: {order.receipt}</p>
          <p>Created: {formatDateInIndia(order.created_at)}</p>
          {!underReview && (
            <>
              {creditUsed > 0 && <p>Total credit used: {formatPlanAmount(creditUsed)}</p>}
              {!!notes?.welcome_credit_paise && <p>Includes welcome credit: {formatPlanAmount(notes.welcome_credit_paise)}</p>}
              {!!notes?.proration_credit_paise && <p>Unused paid time: {formatPlanAmount(notes.proration_credit_paise)}</p>}
              {notes?.unused_credit_paise_after != null && <p>Unused account credit after: {formatPlanAmount(notes.unused_credit_paise_after)}</p>}
            </>
          )}
        </div>
      </details>
      <strong>{formatPlanAmount(order.amount_paise)}</strong>
      {!underReview && order.amount_paise > 0 && (
        <Button variant="outline" size="sm" onClick={() => printInvoice(buildSubscriptionInvoice(order))}>
          <Download /> Download invoice
        </Button>
      )}
    </div>
  );
}

function WelcomeRow({ credit, available }: { credit: WelcomeCredit; available: boolean }) {
  return (
    <div className="billing-record">
      <Gift aria-hidden="true" />
      <details>
        <summary>
          <strong>Welcome credit added <ChevronDown /></strong>
          <span>
            {formatDateInIndia(credit.grantedAt)} · {credit.usedAt ? "Used" : available ? "Available" : "Expired unused"}
          </span>
        </summary>
        <div>
          <p>One-time discount on monthly Starter, Micro or Pro.</p>
          {credit.usedAt
            ? <p>{formatPlanAmount(credit.usedPaise)} used on {formatDateInIndia(credit.usedAt)}</p>
            : <p>Redemption deadline: {formatDateTimeInIndia(credit.expiresAt)} IST</p>}
        </div>
      </details>
      <strong>+{formatPlanAmount(credit.amountPaise)}</strong>
    </div>
  );
}

function CreditRow({ transaction, reversed }: { transaction: CreditTransactionEntry; reversed: boolean }) {
  const debit = transaction.event_type === "credit_used" || transaction.event_type === "admin_credit_reversed";
  const label = {
    credit_used: "Credits used",
    admin_credit_added: reversed ? "Credits added (later reversed)" : "Credits added",
    admin_credit_reversed: "Credit adjustment reversed",
    downgrade_credit_added: "Downgrade credit added",
  }[transaction.event_type];
  return (
    <div className="billing-record">
      <Wallet aria-hidden="true" />
      <details>
        <summary>
          <strong>{label} <ChevronDown /></strong>
          <span>{formatDateInIndia(transaction.created_at)}</span>
        </summary>
        <div>
          {typeof transaction.welcome_credit_paise === "number" && transaction.welcome_credit_paise > 0 && (
            <p>Includes welcome credit: {formatPlanAmount(transaction.welcome_credit_paise)}</p>
          )}
          <p>Balance before: {formatPlanAmount(transaction.balance_before)}</p>
          <p>Balance after: {formatPlanAmount(transaction.balance_after)}</p>
          {transaction.reversal_of && <p>Reverses credit reference: {transaction.reversal_of}</p>}
          {transaction.event_type === "admin_credit_added" && <p>Credit reference: {transaction.id}</p>}
          {transaction.note && <p>{transaction.note}</p>}
          {transaction.payment_order_id && <p>Payment order: {transaction.payment_order_id}</p>}
        </div>
      </details>
      <strong>{debit ? "−" : "+"}{formatPlanAmount(Math.abs(transaction.amount_paise))}</strong>
    </div>
  );
}

export function SubscriptionHistoryClient({
  subscriptionHistory, paymentHistory, creditHistory, welcomeCredit, welcomeCreditPaise,
}: SubscriptionHistoryClientProps) {
  const [showPlans, setShowPlans] = useState(false);
  const reversed = new Set(creditHistory.map((row) => row.reversal_of).filter(Boolean));
  const transactionHistory = [
    ...(welcomeCredit ? [{
      type: "welcome" as const,
      created_at: welcomeCredit.grantedAt,
      credit: welcomeCredit,
    }] : []),
    ...paymentHistory.map((order) => ({
      type: "payment" as const,
      created_at: order.updated_at || order.created_at,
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
            <span className="capitalize">
              {!isSubscriptionCurrent(entry) && entry.status !== "cancelled" ? "Expired" : entry.status.replaceAll("_", " ")}
            </span>
          </div>
        )) : <p className="billing-empty">No subscriptions yet.</p>
      ) : transactionHistory.length ? transactionHistory.map((entry) =>
        entry.type === "welcome"
          ? <WelcomeRow key="welcome" credit={entry.credit} available={welcomeCreditPaise > 0} />
          : entry.type === "payment"
            ? <PaymentRow key={entry.order.id} order={entry.order} />
            : <CreditRow key={entry.transaction.id} transaction={entry.transaction} reversed={reversed.has(entry.transaction.id)} />
      ) : (
        <p className="billing-empty">Your invoices and credit transactions will appear here.</p>
      )}
    </section>
  );
}
