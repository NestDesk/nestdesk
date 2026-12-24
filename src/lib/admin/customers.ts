import { z } from "zod";
import { normalizeIndianPhoneDigits } from "../phone";
import { portfolioTotals } from "./metrics";

export const directoryInput = z.object({
  search: z
    .string()
    .trim()
    .max(254)
    .regex(/^[^\x00-\x1f*]*$/)
    .default(""),
  offset: z.coerce.number().int().min(0).max(10_000_000).default(0),
  limit: z.coerce.number().int().min(1).max(200).default(25),
});

export function maskedContact(value: { email: string | null; phone: string | null }) {
  const [name, domain] = value.email?.split("@") ?? [];
  const phone = value.phone?.replace(/\D/g, "");
  return {
    email: name && domain ? name.slice(0, 1) + "•••@" + domain : null,
    phone: phone && phone.length >= 10 ? "•••••• " + phone.slice(-4) : null,
  };
}

// PostgREST's .or() takes raw grammar. Quote the complete value and escape
// SQL LIKE metacharacters; column names are supplied only by the caller.
export function searchConditions(term: string, fields: string[]) {
  if (z.string().uuid().safeParse(term).success) return "id.eq." + term;
  return fields
    .map((field) => {
      const needle =
        field === "phone" && /^[+()\s.\d-]+$/.test(term) ? normalizeIndianPhoneDigits(term) || term : term;
      return field + ".ilike." + JSON.stringify("%" + needle.replace(/[\\%_]/g, "\\$&") + "%");
    })
    .join(",");
}

export const contactColumns = ["full_name", "phone", "email"];

export type RoomCount = { id: string; hostel_id: string; status: string; capacity: number };
export type Assignment = { hostel_id: string; room_id: string | null; status: string };

// Apply the same occupancy rules on drill-down as on the company overview.
export function propertyCapacity(
  property: { id: string; owner_id: string; is_active: boolean },
  rooms: RoomCount[],
  stays: Assignment[],
) {
  const { capacity, occupied, active, exceptions } = portfolioTotals([property], rooms, stays);
  const blocked = rooms.reduce((sum, room) => sum + room.capacity, 0) - capacity;
  return {
    rooms: rooms.length,
    beds: capacity,
    occupied,
    blocked,
    activeStays: active,
    conflicts: exceptions,
  };
}

export function toOne<T>(relation: T | T[] | null): T | null {
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
}

export type CustomerSearchHit = {
  kind: "Owner" | "Tenant" | "Property" | "Order" | "Rent receipt" | "Case";
  id: string;
  name: string;
  detail: string;
  href: string;
};
