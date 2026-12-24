import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "../../../../../../lib/admin/access";
import { propertyCapacity } from "../../../../../../lib/admin/customers";
import { createAdminClient } from "../../../../../../lib/supabase/admin";
import { readAllPages } from "../../../../../../lib/supabase/read-all-pages";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ ownerId: string }> }) {
  const { denied } = await requireAdmin("customers");
  if (denied) return denied;
  const { ownerId } = await params;
  if (!z.string().uuid().safeParse(ownerId).success) {
    return NextResponse.json({ error: "Invalid owner." }, { status: 400 });
  }
  const admin = createAdminClient();
  try {
    const hostels = await readAllPages((from, to) =>
      admin
        .from("hostels")
        .select("id, owner_id, name, city, state, is_active")
        .eq("owner_id", ownerId)
        .order("created_at")
        .order("id")
        .range(from, to),
    );

    const properties = [];
    // Bound the ID list in each PostgREST request, including large portfolios.
    for (let start = 0; start < hostels.length; start += 50) {
      const subset = hostels.slice(start, start + 50);
      const ids = subset.map((p) => p.id);
      const [floors, rooms, stays] = await Promise.all([
        readAllPages((from, to) =>
          admin
            .from("floors")
            .select("id, hostel_id, name")
            .in("hostel_id", ids)
            .is("deleted_at", null)
            .order("created_at")
            .order("id")
            .range(from, to),
        ),
        readAllPages((from, to) =>
          admin
            .from("rooms")
            .select("id, hostel_id, floor_id, room_number, capacity, status")
            .in("hostel_id", ids)
            .is("deleted_at", null)
            .order("room_number")
            .order("id")
            .range(from, to),
        ),
        readAllPages((from, to) =>
          admin
            .from("tenants")
            .select("id, hostel_id, room_id, full_name, status")
            .in("hostel_id", ids)
            .eq("owner_id", ownerId)
            .eq("status", "active")
            .is("deleted_at", null)
            .order("id")
            .range(from, to),
        ),
      ]);

      for (const property of subset) {
        const propertyRooms = rooms.filter((r) => r.hostel_id === property.id);
        const propertyStays = stays.filter((s) => s.hostel_id === property.id);
        const capacity = propertyCapacity(property, propertyRooms, propertyStays);
        const byRoom = new Map<string, typeof propertyStays>();
        for (const stay of propertyStays) {
          const assigned = byRoom.get(stay.room_id) ?? [];
          assigned.push(stay);
          byRoom.set(stay.room_id, assigned);
        }
        const mappedFloors = floors
          .filter((floor) => floor.hostel_id === property.id)
          .map((floor) => ({
            id: floor.id,
            name: floor.name,
            rooms: propertyRooms
              .filter((room) => room.floor_id === floor.id)
              .map((room) => {
                const assigned = byRoom.get(room.id) ?? [];
                const usable =
                  property.is_active && room.status !== "inactive" && room.status !== "maintenance";
                return {
                  id: room.id,
                  roomNumber: room.room_number,
                  capacity: room.capacity,
                  status: room.status,
                  rentAmount: null,
                  occupiedCount: assigned.length,
                  availableCount: usable ? Math.max(0, room.capacity - assigned.length) : 0,
                  assignedTenants: assigned.map(({ id, full_name, status }) => ({
                    id,
                    full_name,
                    status,
                    phone: null,
                    join_date: null,
                    agreed_rent_amount: null,
                  })),
                };
              }),
          }));
        properties.push({
          id: property.id,
          name: property.name,
          city: property.city,
          state: property.state,
          isActive: property.is_active,
          floors: mappedFloors,
          totalRooms: capacity.rooms,
          totalBeds: capacity.beds,
          occupiedBeds: capacity.occupied,
          vacantBeds: capacity.beds - capacity.occupied,
        });
      }
    }
    return NextResponse.json({ properties }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Failed to load occupancy." }, { status: 500 });
  }
}
