import Link from "next/link";
import { notFound } from "next/navigation";
import { Metric, panel, SectionTitle, Unavailable, Pager } from "../../../../components/admin/AdminUI";
import {
  customerAccess,
  NewCase,
  PreviewLink,
  RecordHeading,
  recordGrid,
  recordLink,
  recordRow,
} from "../../../../components/admin/CustomerRecord";
import { propertyCapacity, toOne } from "../../../../lib/admin/customers";
import { PROPERTY_TYPE_LABELS } from "../../../../lib/property-types";
import { getRoomOccupancyState } from "../../../../lib/room-occupancy";
import { readAllPages } from "../../../../lib/supabase/read-all-pages";

export default async function PropertyRecord({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id, admin, permissions } = await customerAccess(params);
  const { data: property, error } = await admin
    .from("hostels")
    .select(
      "id, name, property_type, property_code, city, state, owner_id, is_active, owners(full_name, onboarding_completed)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) return <Unavailable>Property record unavailable. Refresh to retry.</Unavailable>;
  if (!property) notFound();
  const owner = toOne(property.owners);
  const tenants = "/admin/tenants?property=" + id;
  const size = 25;
  const requested = Number((await searchParams).page);
  const inventory = await Promise.all([
    readAllPages((from, to) =>
      admin
        .from("rooms")
        .select("id, hostel_id, room_number, status, capacity, floors(name)")
        .eq("hostel_id", id)
        .is("deleted_at", null)
        .order("room_number")
        .order("id")
        .range(from, to),
    ),
    readAllPages((from, to) =>
      admin
        .from("tenants")
        .select("id, full_name, hostel_id, room_id, status")
        .eq("owner_id", property.owner_id)
        .eq("hostel_id", id)
        .is("deleted_at", null)
        .eq("status", "active")
        .order("id")
        .range(from, to),
    ),
  ]).catch(() => null);
  const [rooms, stays] = inventory ?? [[], []];
  const counts = propertyCapacity(property, rooms, stays);
  const page =
    Number.isInteger(requested) && requested > 0 && requested <= Math.ceil(rooms.length / size)
      ? requested
      : 1;
  const roomIds = new Set(rooms.map((r) => r.id));
  const unassigned = stays.filter((s) => !roomIds.has(s.room_id));
  function residents(list: typeof stays) {
    return (
      <div className="flex flex-wrap gap-3">
        {list.map((stay) => (
          <Link className={recordLink} key={stay.id} href={"/admin/tenants/" + stay.id}>
            {stay.full_name}
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <RecordHeading
        directory="Properties"
        name={property.name}
        description={[
          property.property_code,
          PROPERTY_TYPE_LABELS[property.property_type],
          property.city,
          property.state,
        ]
          .filter(Boolean)
          .join(" · ")}
        help="Inventory and active stays for this property only. Tenant stays are managed by the property owner."
      >
        {permissions.includes("viewAs") && owner?.onboarding_completed && (
          <PreviewLink owner={property.owner_id} property={id} />
        )}
        {permissions.includes("inbox") && <NewCase type="owner" id={property.owner_id} />}
      </RecordHeading>
      <nav aria-label="Related records" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <span>
          {property.is_active ? "Active" : "Inactive"} · Owner:{" "}
          <Link className={recordLink} href={"/admin/owners/" + property.owner_id}>
            {owner?.full_name || "View account"}
          </Link>
        </span>
        <Link href={tenants} className={recordLink}>
          All tenants →
        </Link>
        {permissions.includes("operations") && (
          <>
            <Link href={"/admin/maintenance?property=" + id} className={recordLink}>
              Maintenance →
            </Link>
            <Link href={"/admin/notices?property=" + id} className={recordLink}>
              Notices →
            </Link>
          </>
        )}
      </nav>
      {!inventory ? (
        <Unavailable>Room and stay data are unavailable. Refresh to retry.</Unavailable>
      ) : (
        <>
          <div className={recordGrid}>
            <Metric
              label="Usable beds occupied"
              help="Active residents in usable rooms divided by sellable capacity. Counts cap at room capacity."
              value={counts.beds ? Math.round((100 * counts.occupied) / counts.beds) + "%" : "—"}
              detail={counts.beds ? counts.occupied + " of " + counts.beds + " beds" : "No usable beds"}
              accent
            />
            <Metric
              label="Vacant beds"
              help="Unoccupied beds in usable rooms only."
              value={counts.beds - counts.occupied}
              detail={counts.rooms + " rooms in total"}
            />
            <Metric
              label="Blocked beds"
              help="Beds excluded because a room is inactive, under maintenance or in an inactive property."
              value={counts.blocked}
              detail="Not available for occupancy"
            />
            <Metric
              label="Active stays"
              help="Includes active stays with a missing, blocked or over-capacity room."
              href={tenants + "&status=active"}
              value={counts.activeStays}
              detail={counts.conflicts ? counts.conflicts + " without usable beds" : "All assignments fit"}
            />
          </div>
          <section className={panel}>
            <SectionTitle
              title="Rooms & residents"
              help="Room occupancy uses active assignments, not a stored occupancy label. Select a name to open that tenant’s record."
            />
            {unassigned.length > 0 && (
              <div className={recordRow}>
                <strong className="text-warning">No matching room</strong>
                {residents(unassigned)}
              </div>
            )}
            {!rooms.length && <p className={recordRow}>No rooms configured.</p>}
            {rooms.slice((page - 1) * size, page * size).map((room) => {
              const list = stays.filter((s) => s.room_id === room.id);
              const state = getRoomOccupancyState(room.status, list.length, room.capacity);
              const blocked = state === "inactive" || state === "maintenance" || !property.is_active;
              return (
                <div key={room.id} className={recordRow}>
                  <div>
                    <p className="font-semibold">
                      {toOne(room.floors)?.name} · Room {room.room_number}
                    </p>
                    <p className="text-xs capitalize text-muted-foreground">
                      {property.is_active ? state.replace("_", " ") : "Property inactive"} · {list.length}/
                      {room.capacity}
                    </p>
                  </div>
                  {(list.length > room.capacity || (blocked && list.length > 0)) && (
                    <span className="text-xs font-medium text-warning">Review assignment</span>
                  )}
                  {residents(list)}
                </div>
              );
            })}
            {rooms.length > size && (
              <Pager path={"/admin/properties/" + id} page={page} total={rooms.length} size={size} />
            )}
          </section>
        </>
      )}
    </div>
  );
}
