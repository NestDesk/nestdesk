import { Building2 } from "lucide-react";
import type { PaymentLedgerRow } from "../../lib/payment-ledger";

export const ledgerSorts = {
  room: "Room number",
  name: "Name (A–Z)",
  due: "Highest due",
  paid: "Highest paid",
};

export type LedgerSort = keyof typeof ledgerSorts;
export type LedgerStatus = "all" | "due" | "partial" | "paid";

function sumRent(rows: PaymentLedgerRow[]) {
  const sums = { rent: 0, received: 0, pending: 0 };
  for (const row of rows) {
    sums.rent += Math.round((row.rent ?? 0) * 100);
    sums.received += Math.round(row.received * 100);
    sums.pending += Math.round((row.pending ?? 0) * 100);
  }
  return { rent: sums.rent / 100, received: sums.received / 100, pending: sums.pending / 100 };
}

export function selectLedger(rows: PaymentLedgerRow[], search: string, status: LedgerStatus, sort: LedgerSort) {
  const term = search.trim().toLowerCase();
  const groups = new Map<string, PaymentLedgerRow[]>();
  const matches = rows.filter((row) => {
    if (status === "paid" && (row.pending !== 0 || !row.received)) return false;
    if ((status === "due" || status === "partial") && !row.pending) return false;
    if (status === "partial" && !row.received) return false;
    return !term || row.full_name.toLowerCase().includes(term) ||
      (row.room_number && ("room " + row.room_number).toLowerCase().includes(term));
  });
  for (const row of matches) {
    const group = groups.get(row.hostel_id);
    if (group) group.push(row);
    else groups.set(row.hostel_id, [row]);
  }
  const properties = Array.from(groups, ([id, tenants]) => {
    // The server's natural room order is also the tie-breaker for other sorts.
    if (sort === "name") tenants.sort((a, b) => a.full_name.localeCompare(b.full_name));
    if (sort === "due") tenants.sort((a, b) => (b.pending ?? -1) - (a.pending ?? -1));
    if (sort === "paid") tenants.sort((a, b) => b.received - a.received);
    return { id, name: tenants[0].hostel_name, tenants, totals: sumRent(tenants) };
  });
  return { properties, count: matches.length, totals: sumRent(matches) };
}

type Ledger = ReturnType<typeof selectLedger>;
type Amount = (amount: number) => string;

export function LedgerTotals({ totals, formatAmount }: { totals: Ledger["totals"]; formatAmount: Amount }) {
  return (
    <dl className="payment-metrics" aria-label="Rent totals for matching tenants">
      <div><dt>Rent</dt><dd>{formatAmount(totals.rent)}</dd></div>
      <div><dt>Paid</dt><dd className="text-success">{formatAmount(totals.received)}</dd></div>
      <div><dt>Due</dt><dd className={totals.pending ? "text-warning" : undefined}>{formatAmount(totals.pending)}</dd></div>
    </dl>
  );
}

export function PaymentsLedger({ ledger, formatAmount }: { ledger: Ledger; formatAmount: Amount }) {
  return (
    <div className="rent-ledger">
      {ledger.properties.map(({ id, name, totals, tenants }) => (
        <section key={id} className="payment-sheet" aria-labelledby={`property-${id}`}>
          <header className="sheet-heading">
            <h3 id={`property-${id}`}><Building2 aria-hidden="true" />{name}</h3>
            <span>{tenants.length} active {tenants.length === 1 ? "tenant" : "tenants"}</span>
          </header>
          <table>
            <caption className="sr-only">Current month rent for {name}</caption>
            <thead>
              <tr>
                <th scope="col" className="ledger-room">Room</th>
                <th scope="col" className="ledger-person">Tenant</th>
                <th scope="col" className="ledger-rate">Rent</th>
                <th scope="col">Paid</th>
                <th scope="col">Due</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((row) => {
                const room = row.room_number ? "Room " + row.room_number : "Unassigned";
                const rent = row.rent === null ? "Not set" : formatAmount(row.rent);
                return (
                  <tr key={row.id}>
                    <td className="ledger-room">{row.room_number || "—"}</td>
                    <th className="ledger-person" scope="row">
                      {row.full_name}
                      <span className="ledger-subline">{room}</span>
                    </th>
                    <td className="ledger-rate">{rent}</td>
                    <td className={row.received ? "text-success" : "text-muted-foreground"}>{formatAmount(row.received)}</td>
                    <td className={row.pending ? "font-semibold text-warning" : "text-muted-foreground"}>
                      {row.pending === null ? "—" : formatAmount(row.pending)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {ledger.properties.length > 1 && (
              <tfoot>
                <tr>
                  <td className="ledger-room" />
                  <th className="ledger-person" scope="row">Subtotal</th>
                  <td className="ledger-rate">{formatAmount(totals.rent)}</td>
                  <td>{formatAmount(totals.received)}</td>
                  <td>{formatAmount(totals.pending)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </section>
      ))}
    </div>
  );
}
