import { compareRoomNumbers } from "./tenant-directory";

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
  hostel_id: string;
  paid_on: string;
  amount: number;
};

export type PaymentLedgerRow = Pick<LedgerTenant,
  "id" | "hostel_id" | "hostel_name" | "room_number" | "full_name"
> & {
  rent: number | null;
  received: number;
  pending: number | null;
};

// Collection uses the agreed monthly rent, not prorated charges or prior billing coverage.
export async function buildPaymentLedger(
  tenants: LedgerTenant[],
  entries: AsyncIterable<PaidLedgerEntry[]>,
  from: string,
  to: string,
) {
  const balances = new Map<string, { hostelId: string; paidPaise: number }>();
  for (const tenant of tenants) {
    if (tenant.status !== "active") continue;
    balances.set(tenant.id, { hostelId: tenant.hostel_id, paidPaise: 0 });
  }

  for await (const batch of entries) {
    for (const payment of batch) {
      if (payment.paid_on < from || payment.paid_on > to) continue;
      const balance = balances.get(payment.tenant_id);
      if (!balance || balance.hostelId !== payment.hostel_id) continue;
      balance.paidPaise += Math.round(Number(payment.amount) * 100);
    }
  }

  const rows: PaymentLedgerRow[] = [];
  for (const tenant of tenants) {
    const balance = balances.get(tenant.id);
    if (!balance) continue;
    const { id, hostel_id, hostel_name, full_name, room_number, agreed_rent_amount } = tenant;
    const rent = agreed_rent_amount == null ? null : Number(agreed_rent_amount);
    rows.push({
      id, hostel_id, hostel_name, full_name, room_number, rent,
      received: balance.paidPaise / 100,
      pending: rent == null ? null : Math.max(0, Math.round(rent * 100) - balance.paidPaise) / 100,
    });
  }
  return rows.sort((a, b) =>
    a.hostel_name.localeCompare(b.hostel_name) || a.hostel_id.localeCompare(b.hostel_id) ||
    Number(!a.room_number) - Number(!b.room_number) ||
    compareRoomNumbers(a.room_number ?? "", b.room_number ?? "") ||
    a.full_name.localeCompare(b.full_name) || a.id.localeCompare(b.id)
  );
}
