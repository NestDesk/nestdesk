import { createClient } from "../../../lib/supabase/server";
import { readAllPages } from "../../../lib/supabase/read-all-pages";
import { PropertyDirectory } from "../../../components/hostels/PropertyDirectory";

export default async function PropertiesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [owner, properties] = await Promise.all([
    user ? supabase.from("owners").select("phone_verified").eq("user_id", user.id).maybeSingle() : null,
    supabase.from("hostels")
      .select("id, name, property_type, address, city, state, pincode, is_active, tenant_join_token, property_code")
      .order("created_at", { ascending: false }),
  ]);

  if (properties.error) {
    return <p role="alert" className="alert-banner-error">Could not load properties. Please reload the page.</p>;
  }
  const ids = properties.data.map(({ id }) => id);
  const counts = new Map(ids.map((id) => [id, { floors: 0, rooms: 0, beds: 0 }]));
  if (ids.length) {
    try {
      const [floors, rooms] = await Promise.all([
        readAllPages((from, to) => supabase.from("floors").select("hostel_id")
          .in("hostel_id", ids).is("deleted_at", null).order("id").range(from, to)),
        readAllPages((from, to) => supabase.from("rooms").select("hostel_id, capacity")
          .in("hostel_id", ids).is("deleted_at", null).order("id").range(from, to)),
      ]);
      for (const floor of floors) counts.get(floor.hostel_id)!.floors++;
      for (const room of rooms) {
        const count = counts.get(room.hostel_id)!;
        count.rooms++;
        count.beds += room.capacity;
      }
    } catch {
      return <p role="alert" className="alert-banner-error">Could not load floor plans. Please reload the page.</p>;
    }
  }

  return (
    <PropertyDirectory
      verified={owner?.data?.phone_verified ?? false}
      properties={properties.data.map((property) => ({ ...property, ...counts.get(property.id)! }))}
    />
  );
}
