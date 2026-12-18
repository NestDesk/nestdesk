import { ChevronRight } from "lucide-react";
import { Badge } from "../ui/badge";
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
      "w-fit rounded-full border-0 px-2 py-0.5 text-xs font-medium",
      status === "paid"
        ? "bg-success/10 text-success"
        : "bg-destructive/10 text-destructive",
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

  return (
    <div className="payment-sheet payment-history">
      <table>
        <caption className="sr-only">Payment history, sorted by {sort.label}</caption>
        <thead>
          <tr>
            <th scope="col" aria-sort={sortDirection("tenant_name", "hostel_name", "room_number")}>Tenant</th>
            <th scope="col" aria-sort={sortDirection("paid_on")}>Paid on</th>
            <th scope="col" aria-sort={sortDirection("month")}>Billing period</th>
            <th scope="col">Status</th>
            <th scope="col" className="text-right" aria-sort={sortDirection("amount")}>Amount</th>
            <th scope="col"><span className="sr-only">Details</span></th>
          </tr>
        </thead>
        <tbody>
          {payments.map((payment) => (
            <tr key={payment.id}>
              <th scope="row">{payment.tenant_name}<small>{location(payment)}</small></th>
              <td>{formatDate(payment.paid_on)}</td>
              <td>{billingPeriod(payment)}</td>
              <td><PaymentStatusBadge status={payment.status} /></td>
              <td className="text-right font-semibold">{formatAmount(payment.amount)}</td>
              <td>
                <button type="button" className="history-details" onClick={() => onDetails(payment)}
                  aria-label={`View payment details for ${payment.tenant_name}, ${formatDate(payment.paid_on)}, ${formatAmount(payment.amount)}`}>
                  <ChevronRight aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
