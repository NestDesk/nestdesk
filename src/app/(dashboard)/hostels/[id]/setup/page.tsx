import { notFound } from "next/navigation";
import { createClient } from "../../../../../lib/supabase/server";
import { readAllPages } from "../../../../../lib/supabase/read-all-pages";
import { PropertySetupManager } from "../../../../../components/hostels/PropertySetupManager";

type Props = { params: Promise<{ id: string }> | { id: string } };

export default async function PropertySetupPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: property, error } = await supabase.from("hostels")
    .select("id, name, is_active, tenant_join_token, property_code")
    .eq("id", id).maybeSingle();

  if (error) throw new Error("Could not load this property.");
  if (!property) notFound();

  const { data: { user } } = await supabase.auth.getUser();
  const [owner, floors, rooms, assignments] = await Promise.all([
    user ? supabase.from("owners").select("phone_verified").eq("user_id", user.id).maybeSingle() : null,
    readAllPages((from, to) => supabase.from("floors").select("id, name, created_at")
      .eq("hostel_id", id).is("deleted_at", null).order("created_at").order("id").range(from, to)),
    readAllPages((from, to) => supabase.from("rooms")
      .select("id, floor_id, room_number, capacity, rent_amount, status, created_at")
      .eq("hostel_id", id).is("deleted_at", null).order("id").range(from, to)),
    readAllPages((from, to) => supabase.from("tenants").select("room_id")
      .eq("hostel_id", id).eq("status", "active").is("deleted_at", null)
      .not("room_id", "is", null).order("id").range(from, to)),
  ]);

  const occupants = new Map<string, number>();
  for (const { room_id } of assignments) occupants.set(room_id, (occupants.get(room_id) ?? 0) + 1);

  return (
    <PropertySetupManager
      key={id}
      hostelId={id}
      propertyName={property.name}
      isPhoneVerified={owner?.data?.phone_verified ?? false}
      isActive={property.is_active}
      tenantJoinToken={property.tenant_join_token}
      propertyCode={property.property_code}
      floors={floors}
      rooms={rooms.map((room) => ({ ...room, occupancy: occupants.get(room.id) ?? 0 }))}
    />
  );
}
