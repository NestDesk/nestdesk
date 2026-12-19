"use client";

import "../../../(dashboard)/payments/payments.css";
import { useMemo, useState } from "react";
import { TenantResource } from "../TenantResource";
import { ArrowUpDown, CalendarDays, ChevronRight, FileDown, Receipt, RotateCcw } from "lucide-react";
import { PaymentDialog } from "../../../../components/payments/PaymentDialog";
import { PaymentStatusBadge, paymentSorts } from "../../../../components/payments/PaymentsHistory";
import { PaymentsLedgerSkeleton } from "../../../../components/payments/PaymentsLedgerSkeleton";
import { METHOD_LABEL as manualMethods } from "../../../../components/tenants/tenant-constants";
import { Badge } from "../../../../components/ui/badge";
import { Button } from "../../../../components/ui/button";
import { DirectorySelect, DirectoryToolbar } from "../../../../components/ui/DirectoryToolbar";
import { ListPagination } from "../../../../components/ui/list-pagination";
import { ValueInfo } from "../../../../components/ui/value-info";
import { formatDateInIndia } from "../../../../lib/date";
import {
  formatBillingPeriod, formatDateShort, formatInvoiceAmount, printInvoice, type InvoicePayment,
} from "../../../../lib/invoice";

type Payment = InvoicePayment & {
  id: string;
  status: "paid" | "disputed" | "pending" | "overdue";
};

type PaymentHistory = {
  payments: Payment[];
  summary: { totalPaid: number; disputedAmount: number };
};

const methodLabels: Record<string, string> = { ...manualMethods, razorpay: "Razorpay" };

const sorts = paymentSorts.filter(({ column }) => column === "paid_on" || column === "amount" || column === "month");
const initialFilters = { search: "", year: "all", method: "all", status: "all", sort: "newest" };
const pageSize = 20;

function methodLabel(method?: string | null) {
  return method ? methodLabels[method] ?? method : "Not specified";
}

function printReceipt(payment: Payment) {
  printInvoice({ ...payment, method: methodLabel(payment.method) });
}

function monthLabel(month: string) {
  return formatDateInIndia(month, { month: "long", year: "numeric" });
}

function Status({ status }: { status: Payment["status"] }) {
  if (status === "paid" || status === "disputed") return <PaymentStatusBadge status={status} />;
  return <Badge variant="warning" className="px-2 py-0.5 font-medium capitalize">{status}</Badge>;
}

function PaymentDetails({ payment, onClose }: { payment: Payment | null; onClose: () => void }) {
  return (
    <PaymentDialog open={!!payment} onClose={onClose} title="Payment details"
      description={payment ? [payment.hostel_name, payment.room_number && `Room ${payment.room_number}`].filter(Boolean).join(" · ") : undefined}
    >
      {payment && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/40 p-4">
            <p className="text-2xl font-semibold tracking-tight">{formatInvoiceAmount(payment.amount)}</p>
            <Status status={payment.status} />
          </div>
          <dl className="my-5 grid grid-cols-2 gap-4 text-sm">
            {[
              ["Payment date", formatDateShort(payment.paid_on)],
              ["Billing period", formatBillingPeriod(payment)],
              ["Method", methodLabel(payment.method)],
              ["Receipt", payment.receipt_number || "Not issued"],
              ...(payment.notes ? [["Notes", payment.notes]] : []),
            ].map(([label, value]) => (
              <div key={label} className={label === "Notes" ? "col-span-2" : "min-w-0"}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {payment.receipt_number && (
            <div className="flex justify-end border-t pt-4">
              <Button type="button" className="h-11 w-full sm:w-auto" onClick={() => printReceipt(payment)}>
                <FileDown aria-hidden="true" /> Print or save receipt
              </Button>
            </div>
          )}
        </>
      )}
    </PaymentDialog>
  );
}

function RentHistory({ payments, summary }: PaymentHistory) {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Payment | null>(null);
  const years = useMemo(() => Array.from(new Set(payments.map((p) => p.paid_on.slice(0, 4)))).sort().reverse(), [payments]);
  const sort = sorts.find(({ value }) => value === filters.sort) ?? sorts[0];
  const changedSettings = Number(filters.year !== "all") + Number(filters.method !== "all")
    + Number(filters.status !== "all") + Number(filters.sort !== initialFilters.sort);

  function changeFilters(update: Partial<typeof filters>) {
    setFilters((previous) => ({ ...previous, ...update }));
    setPage(1);
  }

  const matches = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    return payments.filter((p) => {
      if (filters.year !== "all" && !p.paid_on.startsWith(filters.year)) return false;
      if (filters.status !== "all" && p.status !== filters.status) return false;
      if (filters.method !== "all" && p.method !== filters.method) return false;
      return !term || [p.receipt_number, monthLabel(p.month), p.month, formatDateShort(p.paid_on), p.paid_on, p.notes]
        .some((value) => value?.toLowerCase().includes(term));
    }).sort((a, b) => {
      const order = sort.column === "amount" ? a.amount - b.amount
        : sort.column === "month" ? a.month.localeCompare(b.month) : a.paid_on.localeCompare(b.paid_on);
      return sort.desc ? -order : order;
    });
  }, [payments, filters, sort]);

  const start = (page - 1) * pageSize;
  const rows = matches.slice(start, start + pageSize);
  const sortDirection = sort.desc ? "descending" : "ascending";
  const hasFilters = changedSettings > 0 || !!filters.search;

  return (
    <section id="payment-payments-panel" className="payment-summary" aria-label="Rent payment history">
      <dl className="payment-metrics" aria-label="All-time rent totals">
        <div>
          <dt>Paid · all time</dt>
          <dd className="text-success">
            <ValueInfo label="Total paid" detail="All rent payments marked as paid, excluding disputes. Filters only apply to the history below.">
              {formatInvoiceAmount(summary.totalPaid)}
            </ValueInfo>
          </dd>
        </div>
        <div>
          <dt>Disputed · all time</dt>
          <dd className={summary.disputedAmount ? "text-destructive" : undefined}>
            <ValueInfo label="Disputed payments" detail="Payments marked as disputed are not included in your paid rent.">
              {formatInvoiceAmount(summary.disputedAmount)}
            </ValueInfo>
          </dd>
        </div>
      </dl>

      {payments.length > 0 && (
        <>
          <DirectoryToolbar id="rent-search" label="Payment history" placeholder="Search payments"
            hint="Search by receipt number, billing month, date or notes."
            searchQuery={filters.search} onSearchChange={(search) => changeFilters({ search })}
            changedSettings={changedSettings}
          >
            <DirectorySelect label="Payment year" icon={CalendarDays} value={filters.year} onChange={(year) => changeFilters({ year })}>
              <option value="all">All years</option>
              {years.map((year) => <option key={year} value={year}>{year}</option>)}
            </DirectorySelect>
            <DirectorySelect label="Method" value={filters.method} onChange={(method) => changeFilters({ method })}>
              <option value="all">All methods</option>
              {Object.entries(methodLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </DirectorySelect>
            <DirectorySelect label="Status" value={filters.status} onChange={(status) => changeFilters({ status })}>
              <option value="all">All statuses</option>
              <option value="paid">Paid</option>
              <option value="disputed">Disputed</option>
              <option value="pending">Pending</option>
              <option value="overdue">Overdue</option>
            </DirectorySelect>
            <DirectorySelect label="Sort by" icon={ArrowUpDown} value={filters.sort} onChange={(sort) => changeFilters({ sort })}>
              {sorts.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </DirectorySelect>
          </DirectoryToolbar>
          <div className="payment-results min-h-8">
            <span role="status">
              {matches.length > pageSize && `${start + 1}–${start + rows.length} of `}
              {matches.length} {matches.length === 1 ? "payment" : "payments"}
            </span>
            {hasFilters && (
              <button type="button" onClick={() => changeFilters(initialFilters)} aria-label="Reset filters">
                <RotateCcw aria-hidden="true" /> Reset
              </button>
            )}
          </div>
        </>
      )}

      {!rows.length ? (
        <div className="grid justify-items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center">
          <Receipt aria-hidden="true" className="size-5 text-muted-foreground" />
          <p className="text-sm font-medium">{payments.length ? "No matching payments" : "No payments recorded yet"}</p>
          <p className="text-xs text-muted-foreground">
            {payments.length ? "Try a different search or reset your filters." : "Rent payments will appear here once your property owner records them."}
          </p>
        </div>
      ) : (
        <div className="payment-sheet payment-history">
          <table>
            <caption className="sr-only">Rent payments, sorted by {sort.label}</caption>
            <thead>
              <tr>
                <th scope="col" aria-sort={sort.column === "month" ? sortDirection : undefined}>Billing month</th>
                <th scope="col" aria-sort={sort.column === "paid_on" ? sortDirection : undefined}>Payment date</th>
                <th scope="col">Billing period</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right" aria-sort={sort.column === "amount" ? sortDirection : undefined}>Amount</th>
                <th scope="col"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <th scope="row">
                    {monthLabel(p.month)}
                    {p.receipt_number && (
                      <small>
                        <button type="button" className="relative z-[1] flex max-w-full items-center gap-1 text-left text-primary hover:underline"
                          aria-label={`Print or save receipt ${p.receipt_number}`} onClick={() => printReceipt(p)}>
                          <FileDown aria-hidden="true" className="size-3.5 shrink-0" />
                          <span className="min-w-0">{p.receipt_number}</span>
                        </button>
                      </small>
                    )}
                  </th>
                  <td>{formatDateShort(p.paid_on)}{p.method && <span className="text-xs text-muted-foreground"> · {methodLabel(p.method)}</span>}</td>
                  <td>{formatBillingPeriod(p)}</td>
                  <td><Status status={p.status} /></td>
                  <td className="text-right font-semibold">{formatInvoiceAmount(p.amount)}</td>
                  <td>
                    <button type="button" className="history-details" onClick={() => setSelected(p)}
                      aria-label={`View payment details for ${monthLabel(p.month)}, ${formatDateShort(p.paid_on)}, ${formatInvoiceAmount(p.amount)}`}>
                      <ChevronRight aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ListPagination page={page} total={matches.length} pageSize={pageSize} onPageChange={setPage} label="Payment history pages" />
      <PaymentDetails payment={selected} onClose={() => setSelected(null)} />
    </section>
  );
}

export default function TenantPaymentsPage() {
  return (
    <div className="payments-workspace">
      <TenantResource<PaymentHistory> resource="payments" label="your payment history" loading={<PaymentsLedgerSkeleton />}>
        {(history) => <RentHistory {...history} />}
      </TenantResource>
    </div>
  );
}
