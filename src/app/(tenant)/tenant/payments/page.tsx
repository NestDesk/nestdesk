"use client";

import { ValueInfo } from "../../../../components/ui/value-info";
import { PortalLoading } from "../../../../components/ui/portal-loading";

import { useEffect, useState } from "react";
import { Badge } from "../../../../components/ui/badge";
import { Card, CardContent } from "../../../../components/ui/card";
import { CreditCard, Download, IndianRupee, Receipt } from "lucide-react";
import { toast } from "sonner";
import { formatDateInIndia } from "../../../../lib/date";
import { printInvoice } from "../../../../lib/invoice";
import { getStatusChipClass } from "../../../../lib/status-theme";
import { cn } from "../../../../lib/utils";

type PaymentRow = {
  hostel_name: string;
  tenant_name: string | null;
  room_number: string | null;
  id: string;
  amount: number;
  month: string;
  billing_start?: string | null;
  billing_end?: string | null;
  status: "paid" | "disputed";
  method: string | null;
  receipt_number: string | null;
  notes: string | null;
  paid_on: string;
  created_at: string;
  hostel_billing_address?: string | null;
  hostel_address?: string | null;
  hostel_gst_number?: string | null;
  hostel_pan_number?: string | null;
};

type Summary = {
  totalPaid: number;
  disputedAmount: number;
  total: number;
};

const METHOD_LABEL: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank Transfer",
  razorpay: "Razorpay",
  other: "Other",
};

function formatAmount(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}

function formatMonth(dateStr: string) {
  return formatDateInIndia(dateStr, {
    month: "long",
    year: "numeric",
  });
}

function formatDate(dateStr: string) {
  return formatDateInIndia(dateStr, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatBillingPeriod(payment: PaymentRow) {
  const parts: string[] = [];
  if (payment.billing_start) parts.push(formatDate(payment.billing_start));
  if (payment.billing_end) parts.push(formatDate(payment.billing_end));
  if (parts.length > 0) return parts.join(" - ");
  return formatMonth(payment.month);
}

export default function TenantPaymentsPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [summary, setSummary] = useState<Summary>({
    totalPaid: 0,
    disputedAmount: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/tenant/payments", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json.error ?? "Could not load payments.");
          return;
        }
        setPayments((json.payments ?? []) as PaymentRow[]);
        setSummary(json.summary ?? { totalPaid: 0, disputedAmount: 0, total: 0 });
      } catch {
        toast.error("Network error. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    load().catch(() => {
      // handled
    });
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-xl bg-accent">
          <CreditCard className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Payment History
          </h1>
          <p className="text-sm text-muted-foreground">
            Rent payments and receipts.
          </p>
        </div>
      </div>

      {loading ? (
        <PortalLoading layout="list" />
      ) : (
        <>
          {/* Summary */}
          <dl className="grid grid-cols-2 divide-x rounded-2xl border bg-card shadow-soft">
            <div className="min-w-0 p-4">
              <dt className="text-xs text-muted-foreground">Total Paid</dt>
              <dd className="mt-1 break-words text-xl font-semibold tracking-tight text-success"><ValueInfo label="Total paid" detail="The sum of your rent payments marked as paid.">{formatAmount(summary.totalPaid)}</ValueInfo></dd>
            </div>
            <div className="min-w-0 p-4">
              <dt className="text-xs text-muted-foreground">Disputed</dt>
              <dd className="mt-1 break-words text-xl font-semibold tracking-tight"><ValueInfo label="Disputed payments" detail="Payments marked as disputed are shown separately from your paid rent.">{formatAmount(summary.disputedAmount)}</ValueInfo></dd>
            </div>
          </dl>

          {payments.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-16 text-center">
              <IndianRupee className="h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm font-medium text-foreground">
                No payments recorded yet
              </p>
              <p className="text-xs text-muted-foreground">
                Your rent payment history will appear here once recorded by your
                owner.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {payments.map((p) => (
                <Card
                  key={p.id}
                  className={cn(
                    "rounded-2xl border transition-shadow hover:shadow-sm",
                    p.status === "disputed"
                      ? "border-teal-200/70 dark:border-teal-500/20"
                      : "border-border/70",
                  )}
                >
                  <CardContent className="p-4">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary sm:flex">
                          <IndianRupee className="h-4 w-4" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">
                              {formatMonth(p.month)}
                            </span>
                            <Badge
                              variant="outline"
                              className={cn(
                                "h-5 text-[11px]",
                                getStatusChipClass(p.status),
                              )}
                            >
                              {p.status.charAt(0).toUpperCase() + p.status.slice(1)}
                            </Badge>
                          </div>
                          <p className="text-lg font-semibold tracking-tight text-foreground">
                            {formatAmount(Number(p.amount))}
                            {p.method && (
                              <span className="ml-2 text-xs font-normal text-muted-foreground">
                                via {METHOD_LABEL[p.method] ?? p.method}
                              </span>
                            )}
                          </p>
                          {p.paid_on && (
                            <p className="text-xs text-muted-foreground">
                              Paid on {formatDate(p.paid_on)}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            Billing period: {formatBillingPeriod(p)}
                          </p>
                          {p.notes && (
                            <p className="text-xs text-muted-foreground">
                              Note: {p.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      {p.receipt_number && (
                        <div className="shrink-0 text-left sm:text-right">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 sm:justify-end sm:border-0 sm:pt-0">
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Receipt className="h-3 w-3" />
                              {p.receipt_number}
                            </span>
                            <button
                              type="button"
                              onClick={() => printInvoice(p)}
                              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-input bg-card px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-accent"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
