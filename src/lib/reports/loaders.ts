import { toIndianDateString } from "../date";
import { readAllPages, readPages } from "../supabase/read-all-pages";
import { shiftDate } from "./period";
import { outstandingRent, type PaidCoverage, type ReportRoom, type Resident } from "./residents";
import type { ReportScope } from "./scope";

export async function loadResidents({ admin, ownerId, scopedIds }: ReportScope, activeOnly = false) {
  if (!scopedIds.length) return { residents: [], rooms: new Map<string, ReportRoom>() };
  let tenants = admin.from("tenants")
    .select("id, hostel_id, room_id, full_name, phone, status, join_date, rent_start_date, move_out_date, agreed_rent_amount")
    .eq("owner_id", ownerId).in("hostel_id", scopedIds).is("deleted_at", null).order("id");
  if (activeOnly) tenants = tenants.eq("status", "active");
  const units = admin.from("rooms")
    .select("id, hostel_id, floor_id, room_number, capacity, status, floors(name, hostel_id, deleted_at)")
    .in("hostel_id", scopedIds).is("deleted_at", null).order("id");
  const [residents, records] = await Promise.all([
    readAllPages((from, to) => tenants.range(from, to)),
    readAllPages((from, to) => units.range(from, to)),
  ]);
  const rooms = new Map<string, ReportRoom>();
  for (const { floors, ...room } of records) {
    const floor = floors as unknown as { name: string; hostel_id: string; deleted_at: string | null } | null;
    if (floor && (floor.hostel_id !== room.hostel_id || floor.deleted_at)) continue;
    rooms.set(room.id, { ...room, capacity: Number(room.capacity), floor_name: floor?.name ?? "Unassigned" });
  }
  return { residents: residents as Resident[], rooms };
}

export async function loadDues(
  { admin, scopedIds, hostelNameMap, today }: ReportScope,
  { residents, rooms }: Awaited<ReturnType<typeof loadResidents>>,
) {
  const eligible = residents.filter((tenant) => tenant.status === "active" && tenant.rent_start_date &&
    tenant.rent_start_date <= today && Number(tenant.agreed_rent_amount) > 0);
  const byId = new Map(eligible.map((tenant) => [tenant.id, tenant.hostel_id]));
  const coverage = new Map<string, PaidCoverage>();
  for (let offset = 0; offset < eligible.length; offset += 150) {
    const query = admin.from("payments").select("tenant_id, hostel_id, billing_end, status")
      .in("hostel_id", scopedIds).in("tenant_id", eligible.slice(offset, offset + 150).map(({ id }) => id))
      .in("status", ["paid", "disputed"]).order("id");
    for await (const batch of readPages((from, to) => query.range(from, to))) {
      for (const payment of batch) {
        if (byId.get(payment.tenant_id) !== payment.hostel_id) continue;
        const balance = coverage.get(payment.tenant_id) ?? { covered_till: null, disputed: false };
        if (payment.status === "disputed") balance.disputed = true;
        if (payment.status === "paid" && payment.billing_end &&
          (!balance.covered_till || balance.covered_till < payment.billing_end)) {
          balance.covered_till = payment.billing_end;
        }
        coverage.set(payment.tenant_id, balance);
      }
    }
  }
  return outstandingRent(eligible, rooms, hostelNameMap, coverage, today);
}

type MaintenanceRecord = {
  id: string; hostel_id: string; status: string; created_at: string; updated_at: string;
  title?: string; description?: string | null;
  rooms?: { room_number: string; hostel_id: string; deleted_at: string | null } | null;
};

export async function loadTickets({ admin, scopedIds, hostelNameMap, startDate, endDate }: ReportScope, details = false) {
  if (!scopedIds.length) return [];
  const fields = "id, hostel_id, status, created_at, updated_at";
  const query = admin.from("maintenance_requests")
    .select(details ? `${fields}, title, description, rooms(room_number, hostel_id, deleted_at)` : fields)
    .in("hostel_id", scopedIds).is("deleted_at", null)
    .gte("created_at", `${startDate}T00:00:00+05:30`)
    .lt("created_at", `${shiftDate(endDate, 1)}T00:00:00+05:30`)
    .order("created_at", { ascending: false }).order("id");
  const records = await readAllPages((from, to) => query.range(from, to)
    .overrideTypes<MaintenanceRecord[], { merge: false }>());
  return records.map((row) => {
    const room = row.rooms;
    const raised = toIndianDateString(new Date(row.created_at));
    return {
      id: row.id, hostel_id: row.hostel_id, hostel_name: hostelNameMap.get(row.hostel_id),
      title: row.title, description: row.description, status: row.status,
      room_number: room && room.hostel_id === row.hostel_id && !room.deleted_at ? room.room_number : null,
      raised, created_at: raised, updated_at: toIndianDateString(new Date(row.updated_at)),
      elapsedDays: Math.max(0, Date.parse(row.updated_at) - Date.parse(row.created_at)) / 86_400_000,
    };
  });
}
