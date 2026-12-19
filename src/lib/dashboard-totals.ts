import { getRoomOccupancyState } from "./room-occupancy";

type DashboardResident = {
  id: string;
  hostel_id: string;
  room_id: string | null;
  status: string;
  agreed_rent_amount: number | null;
  rent_start_date: string | null;
  join_date: string | null;
  move_out_date: string | null;
};

type DashboardRoom = { id: string; hostel_id: string; room_number: string; capacity: number; status: string };
type DashboardPayment = { tenant_id: string; hostel_id: string; paid_on: string; billing_end: string | null; amount: number };

export function summarizeDashboardOccupancy(
  hostels: { id: string; name: string }[],
  tenants: (DashboardResident & { full_name: string })[],
  rooms: DashboardRoom[],
) {
  const counts = { active: 0, pending: 0, moved_out: 0, rejected: 0 };
  const roomOccupants = new Map<string, number>();
  for (const { status, room_id } of tenants) {
    if (status === "active" || status === "pending" || status === "moved_out" || status === "rejected") {
      counts[status] += 1;
    }
    if (status === "active" && room_id) {
      roomOccupants.set(room_id, (roomOccupants.get(room_id) ?? 0) + 1);
    }
  }
  const summary = {
    totalRooms: 0, occupiedFullRooms: 0, occupiedPartialRooms: 0, inactiveRooms: 0,
    maintenanceRooms: 0, vacantRooms: 0, totalBeds: 0, occupiedBeds: 0,
  };
  const properties = new Map(hostels.map(({ id, name }) => [id, { id, name, ...summary }]));
  const roomNumbers = new Map<string, string>();
  for (const room of rooms) {
    const property = properties.get(room.hostel_id);
    if (!property) continue;
    roomNumbers.set(room.id, room.room_number);
    const occupants = roomOccupants.get(room.id) ?? 0;
    const state = getRoomOccupancyState(room.status, occupants, room.capacity);
    for (const row of [property, summary]) {
      row.totalRooms += 1;
      if (state === "inactive") {
        row.inactiveRooms += 1;
        continue;
      }
      row.totalBeds += room.capacity;
      row.occupiedBeds += Math.min(room.capacity, occupants);
      if (state === "maintenance") row.maintenanceRooms += 1;
      else if (state === "occupied_full") row.occupiedFullRooms += 1;
      else if (state === "occupied_partial") row.occupiedPartialRooms += 1;
      else row.vacantRooms += 1;
    }
  }
  const recent = tenants
    .filter((tenant) => tenant.status === "active")
    .sort((a, b) => (b.join_date ?? "").localeCompare(a.join_date ?? ""))
    .slice(0, 3)
    .map((tenant) => ({
      id: tenant.id,
      name: tenant.full_name,
      joinDate: tenant.join_date,
      property: properties.get(tenant.hostel_id)?.name,
      room: tenant.room_id ? roomNumbers.get(tenant.room_id) : undefined,
      rent: tenant.agreed_rent_amount,
    }));
  const rate = (row: typeof summary) => row.totalBeds ? row.occupiedBeds / row.totalBeds : 0;
  return {
    summary: { ...summary, vacantBeds: Math.max(0, summary.totalBeds - summary.occupiedBeds) },
    properties: [...properties.values()].filter((row) => row.totalRooms > 0).sort((a, b) => rate(b) - rate(a)),
    tenants: { ...counts, recent },
  };
}

export async function summarizeDashboardBilling(
  residents: DashboardResident[],
  payments: AsyncIterable<DashboardPayment[]>,
  from: string,
  to: string,
  before: string,
) {
  const balances = new Map(residents.flatMap((tenant) => {
    const rentStart = tenant.rent_start_date ?? tenant.join_date;
    const rent = Number(tenant.agreed_rent_amount ?? 0);
    if (rent <= 0 || (rentStart && rentStart > to) || (tenant.move_out_date && tenant.move_out_date < from)) return [];
    const balance = {
      tenant, rentStart, rent, received: 0, billingEnd: null as string | null, paidThisMonth: false,
    };
    return [[tenant.id, balance] as const];
  }));
  let received = 0;
  for await (const batch of payments) {
    for (const payment of batch) {
      if (payment.paid_on > to) continue;
      const currentMonth = payment.paid_on >= from && payment.paid_on < before;
      const amount = Number(payment.amount);
      if (currentMonth) received += amount;
      const balance = balances.get(payment.tenant_id);
      if (!balance || balance.tenant.hostel_id !== payment.hostel_id) continue;
      if (currentMonth) balance.paidThisMonth = true;
      if (balance.rentStart && payment.paid_on < balance.rentStart) continue;
      if (currentMonth) balance.received += amount;
      if (payment.billing_end && (!balance.billingEnd || payment.billing_end > balance.billingEnd)) {
        balance.billingEnd = payment.billing_end;
      }
    }
  }
  let expected = 0;
  for (const { tenant, billingEnd, received: tenantReceived, rent, paidThisMonth } of balances.values()) {
    if (tenant.status === "active" || paidThisMonth) {
      expected += tenantReceived + (billingEnd && billingEnd >= to ? 0 : rent);
    }
  }
  return { received, expected };
}
