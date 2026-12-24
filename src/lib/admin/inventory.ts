import type { SupabaseClient } from "@supabase/supabase-js";
import { readAllPages } from "../supabase/read-all-pages";
import { propertyCapacity } from "./customers";

export async function loadInventory(
  admin: SupabaseClient,
  properties: {
    id: string;
    owner_id: string;
    is_active: boolean;
  }[],
) {
  const ids = properties.map((p) => p.id);
  if (!ids.length) return new Map<string, ReturnType<typeof propertyCapacity>>();
  const [rooms, stays] = await Promise.all([
    readAllPages((from, to) =>
      admin
        .from("rooms")
        .select("id, hostel_id, status, capacity")
        .in("hostel_id", ids)
        .is("deleted_at", null)
        .order("id")
        .range(from, to),
    ),
    readAllPages((from, to) =>
      admin
        .from("tenants")
        .select("hostel_id, owner_id, room_id, status")
        .in("hostel_id", ids)
        .is("deleted_at", null)
        .eq("status", "active")
        .order("id")
        .range(from, to),
    ),
  ]);
  return new Map(
    properties.map((property) => [
      property.id,
      propertyCapacity(
        property,
        rooms.filter((room) => room.hostel_id === property.id),
        stays.filter((stay) => stay.hostel_id === property.id && stay.owner_id === property.owner_id),
      ),
    ]),
  );
}
