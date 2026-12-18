export type LedgerTenant = {
  id: string;
  hostel_id: string;
  hostel_name: string;
  room_number: string | null;
  full_name: string;
  status: string;
  rent_start_date: string | null;
  join_date: string | null;
  move_out_date: string | null;
  agreed_rent_amount: number | null;
};

type PaidLedgerEntry = {
  tenant_id: string;
  paid_on: string;
  billing_end: string | null;
  amount: number;
};

export async function buildPaymentLedger(
  tenants: LedgerTenant[],
  entries: AsyncIterable<PaidLedgerEntry[]>,
  from?: string,
  to?: string,
) {
  const balances = new Map(tenants.flatMap((tenant) => {
    const rentStart = tenant.rent_start_date ?? tenant.join_date;
    if (rentStart && to && rentStart > to) return [];
    const balance = {
      tenant, rentStart, received: 0, billingEnd: null as string | null, paidInRange: false,
    };
    return [[tenant.id, balance] as const];
  }));
  for await (const batch of entries) {
    for (const payment of batch) {
      const balance = balances.get(payment.tenant_id);
      if (!balance || (to && payment.paid_on > to)) continue;
      const inRange = !from || payment.paid_on >= from;
      if (inRange) balance.paidInRange = true;
      if (balance.rentStart && payment.paid_on < balance.rentStart) continue;

      if (inRange) balance.received += Number(payment.amount);
      if (payment.billing_end && (!balance.billingEnd || payment.billing_end > balance.billingEnd)) {
        balance.billingEnd = payment.billing_end;
      }
    }
  }

  const totals = new Map<string, { received: number; pending: number }>();
  const rows = [...balances.values()].flatMap(({ tenant, received, billingEnd, paidInRange }) => {
    if ((tenant.status === "moved_out" || !tenant.room_number) && !paidInRange) return [];
    const billing_end = billingEnd ?? (tenant.status === "moved_out" ? tenant.move_out_date : null);
    const pending = billing_end && (!to || billing_end >= to) ? 0 : Number(tenant.agreed_rent_amount ?? 0);
    const property = totals.get(tenant.hostel_id) ?? { received: 0, pending: 0 };
    property.received += received;
    property.pending += pending;
    totals.set(tenant.hostel_id, property);
    return [{ ...tenant, billing_end, coverage_from_move_out: !billingEnd && Boolean(billing_end), received, pending }];
  });
  const compareRooms = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  rows.sort((a, b) => {
    const left = a.room_number?.trim() ?? "";
    const right = b.room_number?.trim() ?? "";
    return a.hostel_name.localeCompare(b.hostel_name) ||
      a.hostel_id.localeCompare(b.hostel_id) ||
      Number(/^g/i.test(right)) - Number(/^g/i.test(left)) ||
      compareRooms.compare(left, right) || a.full_name.localeCompare(b.full_name) || a.id.localeCompare(b.id);
  });
  return rows.map((row) => {
    const property = totals.get(row.hostel_id);
    return {
      id: row.id, hostel_id: row.hostel_id, hostel_name: row.hostel_name,
      full_name: row.full_name, room_number: row.room_number, status: row.status,
      billing_end: row.billing_end, coverage_from_move_out: row.coverage_from_move_out,
      received: row.received, pending: row.pending,
      property_received: property?.received ?? 0, property_pending: property?.pending ?? 0,
    };
  });
}
