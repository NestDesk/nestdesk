import { getRoomOccupancyState } from "../room-occupancy";
import { calculateDirectoryCoverage, compareRoomNumbers } from "../tenant-directory";
import { daysBetween, type ReportRange } from "./period";

export type Resident = {
  id: string;
  hostel_id: string;
  room_id: string | null;
  full_name: string;
  phone: string | null;
  status: string;
  join_date: string | null;
  rent_start_date: string | null;
  move_out_date: string | null;
  agreed_rent_amount: number | null;
};

export type ReportRoom = {
  id: string;
  hostel_id: string;
  floor_id: string;
  floor_name: string;
  room_number: string;
  capacity: number;
  status: string;
};

export type Movement = {
  id: string;
  hostel_id: string;
  hostel_name: string;
  tenant_name: string;
  room_number: string | null;
  event: "move_in" | "move_out";
  date: string;
  stay_days: number | null;
};

export function roomFor(tenant: Resident, rooms: Map<string, ReportRoom>) {
  const room = tenant.room_id ? rooms.get(tenant.room_id) : null;
  return room?.hostel_id === tenant.hostel_id ? room : null;
}

export function roomReport(
  rooms: Map<string, ReportRoom>, residents: Resident[], names: Map<string, string>,
  range: ReportRange, today: string,
) {
  const counts = new Map<string, number>();
  const movements: Movement[] = [];
  let active = 0;
  let pending = 0;
  let stayDays = 0;
  let knownStays = 0;
  for (const tenant of residents) {
    if (!names.has(tenant.hostel_id)) continue;
    if (tenant.status === "pending") pending++;
    if (tenant.status !== "active" && tenant.status !== "moved_out") continue;
    const room = roomFor(tenant, rooms);
    const joined = tenant.join_date ?? tenant.rent_start_date;
    if (tenant.status === "active") {
      active++;
      if (room) counts.set(room.id, (counts.get(room.id) ?? 0) + 1);
      if (joined && joined <= today) {
        stayDays += daysBetween(joined, today);
        knownStays++;
      }
    }
    function addMovement(event: Movement["event"], date: string | null) {
      if (!date || date < range.startDate || date > range.endDate) return;
      movements.push({
        id: `${tenant.id}-${event}`, hostel_id: tenant.hostel_id,
        hostel_name: names.get(tenant.hostel_id)!, tenant_name: tenant.full_name,
        room_number: room?.room_number ?? null, date, event,
        stay_days: event === "move_out" && joined && joined <= date ? daysBetween(joined, date) : null,
      });
    }
    addMovement("move_in", joined);
    if (tenant.status === "moved_out") addMovement("move_out", tenant.move_out_date);
  }

  const table = [...rooms.values()].filter((room) => names.has(room.hostel_id)).map((room) => {
    const count = counts.get(room.id) ?? 0;
    const status = getRoomOccupancyState(room.status, count, room.capacity);
    const occupied = status === "inactive" ? 0 : Math.min(count, room.capacity);
    const unfilled = status === "inactive" ? 0 : room.capacity - occupied;
    return {
      ...room, hostel_name: names.get(room.hostel_id)!, status, occupied,
      vacant: status === "maintenance" ? 0 : unfilled,
      blocked: status === "maintenance" ? unfilled : 0,
    };
  }).sort((left, right) => left.hostel_name.localeCompare(right.hostel_name) ||
    compareRoomNumbers(left.room_number, right.room_number));
  movements.sort((left, right) => right.date.localeCompare(left.date));
  return { table, movements, active, pending, averageStay: knownStays ? Math.round(stayDays / knownStays) : null };
}

export type RoomRow = ReturnType<typeof roomReport>["table"][number];

export function emptyCapacity() {
  return {
    totalRooms: 0, totalBeds: 0, occupiedBeds: 0, availableBeds: 0, blockedBeds: 0,
    inactiveRooms: 0, maintenanceRooms: 0, vacantRooms: 0, occupiedPartialRooms: 0, occupiedFullRooms: 0,
  };
}

export type Capacity = ReturnType<typeof emptyCapacity>;

export function addRoom(totals: Capacity, room: RoomRow) {
  totals.totalRooms++;
  if (room.status === "inactive") {
    totals.inactiveRooms++;
    return totals;
  }
  totals.totalBeds += room.capacity;
  totals.occupiedBeds += room.occupied;
  totals.availableBeds += room.vacant;
  totals.blockedBeds += room.blocked;
  if (room.status === "maintenance") totals.maintenanceRooms++;
  else if (room.status === "vacant") totals.vacantRooms++;
  else if (room.status === "occupied_full") totals.occupiedFullRooms++;
  else totals.occupiedPartialRooms++;
  return totals;
}

export const ageBands = ["0–30 days", "31–60 days", "61–90 days", "91+ days"] as const;

export type PaidCoverage = { covered_till: string | null; disputed: boolean };

export function outstandingRent(
  residents: Resident[], rooms: Map<string, ReportRoom>, names: Map<string, string>,
  payments: Map<string, PaidCoverage>, today: string,
) {
  const tenants = residents.filter((tenant) => tenant.status === "active" && names.has(tenant.hostel_id))
    .map((tenant) => {
      const latest = payments.get(tenant.id)?.covered_till;
      const covered_till = latest && tenant.rent_start_date && latest >= tenant.rent_start_date ? latest : null;
      return { ...tenant, covered_till };
    });
  const coverage = calculateDirectoryCoverage(tenants, today);
  return tenants.flatMap((tenant) => {
    const balance = coverage[tenant.id];
    if (!balance?.pendingFrom || !balance.pendingAmount) return [];
    const age = daysBetween(balance.pendingFrom, today);
    return [{
      id: tenant.id, hostel_id: tenant.hostel_id, hostel_name: names.get(tenant.hostel_id)!,
      tenant_name: tenant.full_name, phone: tenant.phone, room_number: roomFor(tenant, rooms)?.room_number ?? null,
      pending_from: balance.pendingFrom, month: balance.pendingFrom.slice(0, 7),
      amount: balance.pendingAmount, status: payments.get(tenant.id)?.disputed ? "disputed" : "pending",
      aging_days: age, bucket: ageBands[age <= 30 ? 0 : age <= 60 ? 1 : age <= 90 ? 2 : 3],
    }];
  }).sort((left, right) => right.aging_days - left.aging_days);
}

export type DueRow = ReturnType<typeof outstandingRent>[number];
