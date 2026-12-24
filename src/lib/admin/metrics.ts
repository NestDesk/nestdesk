import { getMonthRange, toIndianDateString } from "../date";
import { getRoomOccupancyState } from "../room-occupancy";

const DAY = 86_400_000;

export function activityPeriod(filter?: string, now = new Date()) {
  const end = toIndianDateString(now);
  const days = filter === "7" ? 7 : filter === "30" ? 30 : null;
  const start = days
    ? toIndianDateString(new Date(now.getTime() - (days - 1) * DAY))
    : getMonthRange(0, end.slice(0, 7)).from;
  return { start, end, filter: days?.toString() ?? "month" };
}

// Use complete IST signup days, always allowing seven full days for activation.
export function cohortRange(now = new Date()) {
  const ago = (n: number) => toIndianDateString(new Date(now.getTime() - n * DAY));
  return { from: ago(37), through: ago(8), before: ago(7) };
}

type Owner = { id: string; full_name: string; created_at: string };
type Property = { id: string; owner_id: string; is_active: boolean };
type Room = { id: string; hostel_id: string; capacity: number; status: string };
type Stay = { owner_id: string; status: string; first_activated_at: string | null };

export function activationRows(owners: Owner[], properties: Property[], rooms: Room[], stays: Stay[]) {
  const byOwner = new Map(
    owners.map((o) => [
      o.id,
      {
        ...o,
        property: false,
        inventory: false,
        first: null as string | null,
        incomplete: false,
      },
    ]),
  );
  const hosts = new Map(properties.map((p) => [p.id, p]));
  for (const p of properties) {
    const owner = byOwner.get(p.owner_id);
    if (owner && p.is_active) owner.property = true;
  }
  for (const r of rooms) {
    const host = hosts.get(r.hostel_id);
    if (!host?.is_active || r.status === "maintenance" || r.status === "inactive" || r.capacity <= 0)
      continue;
    const owner = byOwner.get(host.owner_id);
    if (owner) owner.inventory = true;
  }
  for (const stay of stays) {
    const owner = byOwner.get(stay.owner_id);
    if (!owner) continue;
    const date = stay.first_activated_at;
    if (!date || !Number.isFinite(Date.parse(date)) || Date.parse(date) < Date.parse(owner.created_at)) {
      if (stay.status === "active" || stay.status === "moved_out") owner.incomplete = true;
    } else if (!owner.first || Date.parse(date) < Date.parse(owner.first)) owner.first = date;
  }
  return Array.from(byOwner.values()).map((row) => {
    const activated = !!row.first && Date.parse(row.first) - Date.parse(row.created_at) <= 7 * DAY;
    return { ...row, outcome: activated ? "activated" : row.incomplete ? "unknown" : "missed" };
  });
}

export function summarizeActivation(rows: ReturnType<typeof activationRows>) {
  const count = (kind: string) => rows.filter((r) => r.outcome === kind).length;
  const activated = count("activated"),
    unknown = count("unknown");
  const eligible = rows.length - unknown;
  return {
    total: rows.length,
    eligible,
    activated,
    unknown,
    missed: count("missed"),
    property: rows.filter((r) => r.property).length,
    inventory: rows.filter((r) => r.inventory).length,
    rate: eligible ? Math.round((activated / eligible) * 100) : null,
  };
}

export function portfolioTotals(
  properties: Property[],
  rooms: Room[],
  stays: { hostel_id: string; room_id: string | null; status: string }[],
) {
  const live = new Set(properties.filter((p) => p.is_active).map((p) => p.id));
  const counts = new Map<string, number>();
  let active = 0,
    pending = 0,
    occupied = 0,
    capacity = 0;
  for (const stay of stays) {
    if (stay.status === "pending") pending++;
    if (stay.status !== "active") continue;
    active++;
    if (stay.room_id) {
      const key = stay.hostel_id + ":" + stay.room_id;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  for (const room of rooms) {
    if (!live.has(room.hostel_id)) continue;
    const n = counts.get(room.hostel_id + ":" + room.id) ?? 0;
    const state = getRoomOccupancyState(room.status, n, room.capacity);
    if (state === "maintenance" || state === "inactive") continue;
    occupied += Math.min(n, room.capacity);
    capacity += room.capacity;
  }
  return { properties: live.size, active, pending, occupied, capacity, exceptions: active - occupied };
}
