import { ChevronRight, Receipt } from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { cn } from "../../lib/utils";
import type { PaymentMethod, PaymentStatus } from "./RecordPaymentModal";

export type PaymentRow = {
  id: string;
  tenant_id: string;
  tenant_name: string;
  room_number: string | null;
  tenant_status?: string | null;
  tenant_move_out_date?: string | null;
  hostel_id: string;
  hostel_name: string;
  hostel_location: string | null;
  hostel_address?: string | null;
  hostel_city?: string | null;
  hostel_state?: string | null;
  hostel_pincode?: string | null;
  hostel_billing_address?: string | null;
  hostel_gst_number?: string | null;
  hostel_pan_number?: string | null;
  amount: number;
  month: string;
  status: PaymentStatus;
  method: PaymentMethod | null;
  receipt_number: string | null;
  notes: string | null;
  paid_at: string | null;
  paid_on: string;
  billing_start: string;
  billing_end: string;
  created_at: string;
  updated_at: string;
};

export const paymentSorts = [
  { value: "newest", label: "Newest first", column: "paid_on", desc: true },
  { value: "oldest", label: "Oldest first", column: "paid_on", desc: false },
  { value: "highest", label: "Highest amount", column: "amount", desc: true },
  { value: "lowest", label: "Lowest amount", column: "amount", desc: false },
  { value: "tenant", label: "Tenant name (A–Z)", column: "tenant_name", desc: false },
  { value: "property", label: "Property name (A–Z)", column: "hostel_name", desc: false },
  { value: "room", label: "Room number", column: "room_number", desc: false },
  { value: "period", label: "Latest billing month", column: "month", desc: true },
] as const;

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <Badge className={cn(
      "w-fit border font-semibold",
      status === "paid"
        ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
        : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/70 dark:text-rose-200",
    )}>
      {status === "paid" ? "Paid" : "Disputed"}
    </Badge>
  );
}

export function PaymentsHistory({ payments, sort, formatAmount, formatDate, billingPeriod, onDetails }: {
  payments: PaymentRow[];
  sort: (typeof paymentSorts)[number];
  formatAmount: (amount: number) => string;
  formatDate: (date: string) => string;
  billingPeriod: (payment: PaymentRow) => string;
  onDetails: (payment: PaymentRow) => void;
}) {
  function sortDirection(...columns: string[]) {
    return columns.includes(sort.column) ? (sort.desc ? "descending" : "ascending") : undefined;
  }

  function location(payment: PaymentRow) {
    const room = payment.room_number ? `Room ${payment.room_number}` : payment.tenant_status === "moved_out" ? "Moved out" : "No room assigned";
    return `${payment.hostel_name} · ${room}`;
  }

  function details(payment: PaymentRow) {
    return (
      <Button
        type="button"
        variant="ghost"
        aria-label={`View payment details for ${payment.tenant_name}, ${formatDate(payment.paid_on)}, ${formatAmount(payment.amount)}`}
        className="h-11 px-2"
        onClick={() => onDetails(payment)}
      >
        Details <ChevronRight aria-hidden="true" />
      </Button>
    );
  }

  return (
    <div className="min-w-0 rounded-2xl border bg-card shadow-sm">
      <ul role="list" className="divide-y lg:hidden">
        {payments.map((payment) => (
          <li key={payment.id} className="px-4 pt-3 sm:px-5 sm:pt-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <div className="min-w-0">
                <p className="break-words font-semibold">{payment.tenant_name}</p>
                <p className="mt-0.5 break-words text-sm text-muted-foreground">{location(payment)}</p>
              </div>
              <div className="grid max-w-[42vw] justify-items-end gap-1.5 text-right">
                <p className="break-all text-base font-bold tabular-nums">{formatAmount(payment.amount)}</p>
                <PaymentStatusBadge status={payment.status} />
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 border-t border-border/70">
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Receipt aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="sr-only">Payment date: </span>{formatDate(payment.paid_on)}
              </p>
              {details(payment)}
            </div>
          </li>
        ))}
      </ul>

      <table className="hidden w-full text-left text-sm lg:table">
        <caption className="sr-only">Payment history</caption>
        <thead className="bg-muted/40 text-muted-foreground">
          <tr>
            <th scope="col" aria-sort={sortDirection("tenant_name", "hostel_name", "room_number")} className="rounded-tl-2xl px-5 py-3 font-semibold">Tenant / property / room</th>
            <th scope="col" aria-sort={sortDirection("paid_on")} className="px-3 py-3 font-semibold">Payment date</th>
            <th scope="col" aria-sort={sortDirection("amount")} className="px-3 py-3 text-right font-semibold">Amount</th>
            <th scope="col" className="px-3 py-3 font-semibold">Status</th>
            <th scope="col" aria-sort={sortDirection("month")} className="px-3 py-3 font-semibold">Billing period</th>
            <th scope="col" className="rounded-tr-2xl px-4 py-3"><span className="sr-only">Details</span></th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {payments.map((payment) => (
            <tr key={payment.id} className="border-t hover:bg-muted/35">
              <th scope="row" className="break-words px-5 py-3 font-semibold">
                {payment.tenant_name}
                <span className="block text-xs font-normal text-muted-foreground">{location(payment)}</span>
              </th>
              <td className="px-3 py-3">{formatDate(payment.paid_on)}</td>
              <td className="px-3 py-3 text-right font-semibold tabular-nums">{formatAmount(payment.amount)}</td>
              <td className="px-3 py-3"><PaymentStatusBadge status={payment.status} /></td>
              <td className="px-3 py-3 text-muted-foreground">{billingPeriod(payment)}</td>
              <td className="px-4 py-2 text-right">{details(payment)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
