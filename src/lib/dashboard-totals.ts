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

type DashboardRoom = { id: string; hostel_id: string; capacity: number; status: string };
type DashboardPayment = { tenant_id: string; hostel_id: string; paid_on: string; billing_end: string | null; amount: number };

export function summarizeDashboardOccupancy(
  hostels: { id: string; name: string }[],
  tenants: DashboardResident[],
  rooms: DashboardRoom[],
) {
  const active = tenants.filter((tenant) => tenant.status === "active");
  const roomOccupants = new Map<string, number>();
  for (const { room_id } of active) {
    if (room_id) roomOccupants.set(room_id, (roomOccupants.get(room_id) ?? 0) + 1);
  }
  const properties = new Map(hostels.map(({ id, name }) => [id, {
    id, name, totalRooms: 0, occupiedRooms: 0, inactiveRooms: 0,
    maintenanceRooms: 0, vacantRooms: 0, totalBeds: 0, occupiedBeds: 0,
  }]));
  for (const room of rooms) {
    const property = properties.get(room.hostel_id);
    if (!property) continue;
    const occupants = roomOccupants.get(room.id) ?? 0;
    property.totalRooms += 1;
    if (room.status === "inactive") {
      property.inactiveRooms += 1;
      continue;
    }
    property.totalBeds += room.capacity;
    property.occupiedBeds += Math.min(room.capacity, occupants);
    if (room.status === "maintenance") property.maintenanceRooms += 1;
    else if (occupants || room.status === "occupied" || room.status === "occupied_partial") property.occupiedRooms += 1;
    else property.vacantRooms += 1;
  }
  return { activeTenants: active.length, properties: [...properties.values()].filter((row) => row.totalRooms > 0) };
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
