import { ValueInfo } from "../ui/value-info";
import { Building2, CircleAlert } from "lucide-react";
import { Badge } from "../ui/badge";

export type PaymentLedgerRow = {
  id: string;
  hostel_id: string;
  hostel_name: string;
  room_number: string | null;
  full_name: string;
  status: string;
  billing_end: string | null;
  coverage_from_move_out: boolean;
  received: number;
  pending: number;
  property_received: number;
  property_pending: number;
};

function roomLabel(row: PaymentLedgerRow) {
  if (row.status === "moved_out") return "Moved out";
  return row.room_number ? `Room ${row.room_number}` : "No room assigned";
}

const pendingHelp =
  "Agreed rent is flagged when payments don’t cover the end of the selected month. It isn’t a balance or a calculation of arrears.";

const reviewBadgeClass =
  "border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-200";

export function PaymentsLedger({
  rows,
  formatAmount,
  formatDate,
}: {
  rows: PaymentLedgerRow[];
  formatAmount: (amount: number) => string;
  formatDate: (date: string) => string;
}) {
  const properties = new Map<string, PaymentLedgerRow[]>();
  for (const row of rows) {
    const group = properties.get(row.hostel_id);
    if (group) group.push(row);
    else properties.set(row.hostel_id, [row]);
  }

  function coverage(row: PaymentLedgerRow) {
    if (!row.billing_end) return "No paid period";
    return row.coverage_from_move_out ? "No paid period recorded" : formatDate(row.billing_end);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 border-l-2 border-warning/50 pl-3 text-xs leading-relaxed text-muted-foreground">
        <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
        <p>Pending amounts flag month-end coverage, not arrears.</p>
      </div>

      {Array.from(properties, ([id, tenants]) => {
        const property = tenants[0];
        return (
          <section
            key={id}
            aria-labelledby={`collection-${id}`}
            className="min-w-0 rounded-2xl border bg-card shadow-sm"
          >
            <header className="grid gap-3 rounded-t-2xl border-b bg-muted/40 p-3.5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Building2 aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0">
                  <h3 id={`collection-${id}`} className="break-words text-sm font-semibold">
                    {property.hostel_name}
                  </h3>
                  <p className="text-xs text-muted-foreground">All tenants · selected period</p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-4 lg:min-w-64">
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-muted-foreground">Received</dt>
                  <dd className="break-words text-lg font-semibold tracking-tight tabular-nums">
                    <ValueInfo
                      label="Received"
                      detail="Payments received for all tenants at this property during the selected period."
                    >
                      {formatAmount(property.property_received)}
                    </ValueInfo>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-muted-foreground">Pending Amount</dt>
                  <dd className="break-words text-lg font-semibold tracking-tight tabular-nums">
                    <ValueInfo label="Pending amount" detail={pendingHelp}>
                      {formatAmount(property.property_pending)}
                    </ValueInfo>
                  </dd>
                </div>
              </dl>
            </header>

            <ul role="list" className="divide-y lg:hidden">
              {tenants.map((row) => (
                <li key={row.id} className="ledger-line px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{row.full_name}</p>
                      <p className="text-sm text-muted-foreground">{roomLabel(row)}</p>
                    </div>
                    {row.pending > 0 && <Badge className={`shrink-0 ${reviewBadgeClass}`}>Review</Badge>}
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-xs text-muted-foreground">Received</dt>
                      <dd className="break-words font-semibold tabular-nums">
                        {formatAmount(row.received)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Pending Amount</dt>
                      <dd className="break-words font-semibold tabular-nums">
                        <ValueInfo label="Pending amount" detail={pendingHelp}>
                          {formatAmount(row.pending)}
                        </ValueInfo>
                      </dd>
                    </div>
                    <div className="col-span-2 flex flex-wrap items-baseline gap-x-2 text-xs">
                      <dt className="text-xs text-muted-foreground">Paid through</dt>
                      <dd>{coverage(row)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            <table className="hidden w-full text-left text-sm lg:table">
              <caption className="sr-only">Rent collection for {property.hostel_name}</caption>
              <thead className="bg-muted/30 text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Tenant
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Paid through
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Received
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Pending Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {tenants.map((row) => (
                  <tr key={row.id} className="border-t hover:bg-muted/40">
                    <th scope="row" className="break-words px-5 py-3 font-semibold">
                      {row.full_name}
                      <span className="block font-normal text-muted-foreground">{roomLabel(row)}</span>
                    </th>
                    <td className="px-4 py-3">{coverage(row)}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {formatAmount(row.received)}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums">
                      {row.pending > 0 && <Badge className={`mr-2 ${reviewBadgeClass}`}>Review</Badge>}
                      <ValueInfo label="Pending amount" detail={pendingHelp}>
                        {formatAmount(row.pending)}
                      </ValueInfo>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
    </div>
  );
}
