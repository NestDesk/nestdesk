import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "../../../../lib/admin/access";
import {
  contactColumns,
  directoryInput,
  maskedContact,
  searchConditions,
  toOne,
} from "../../../../lib/admin/customers";
import { loadInventory } from "../../../../lib/admin/inventory";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { readCountedPage } from "../../../../lib/supabase/read-all-pages";

const filters = directoryInput.extend({
  owner: z.string().uuid().optional(),
  limit: z.number().int().min(1).max(50).default(25),
});
const schema = z.discriminatedUnion("kind", [
  filters.extend({
    kind: z.literal("tenants"),
    property: z.string().uuid().optional(),
    status: z.enum(["active", "pending", "rejected", "moved_out"]).optional(),
  }),
  filters.extend({ kind: z.literal("properties"), status: z.enum(["active", "inactive"]).optional() }),
]);

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  const { denied } = await requireAdmin("customers");
  if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid directory filters." }, { status: 400 });
  const input = parsed.data;
  const { search, offset, limit, owner, status } = input;
  const admin = createAdminClient();
  try {
    if (input.kind === "tenants") {
      const { rows, total } = await readCountedPage(
        (from, to) => {
          let query = admin
            .from("tenants")
            .select(
              "id, full_name, email, phone, phone_verified, auth_user_id, status, hostel_id, owner_id, join_date, created_at, hostels!tenants_hostel_id_fkey(name), rooms(room_number), owners(full_name)",
              { count: "exact" },
            )
            .is("deleted_at", null)
            .order("created_at", { ascending: false })
            .order("id")
            .range(from, to);
          if (owner) query = query.eq("owner_id", owner);
          if (input.property) query = query.eq("hostel_id", input.property);
          if (status) query = query.eq("status", status);
          if (search) query = query.or(searchConditions(search, contactColumns));
          return query;
        },
        offset,
        limit,
      );
      const tenants = rows.map((t) => ({
        id: t.id,
        name: t.full_name,
        ...maskedContact(t),
        ownerId: t.owner_id,
        owner: toOne(t.owners)?.full_name,
        property: toOne(t.hostels)?.name,
        propertyId: t.hostel_id,
        room: toOne(t.rooms)?.room_number,
        status: t.status,
        joined: t.join_date,
        created: t.created_at,
        linked: !!t.auth_user_id,
        verified: t.phone_verified,
      }));
      return NextResponse.json({ tenants, total }, { headers });
    }

    const { rows, total } = await readCountedPage(
      (from, to) => {
        let query = admin
          .from("hostels")
          .select(
            "id, owner_id, name, property_type, property_code, city, state, is_active, created_at, owners(full_name, email, phone), matched:owners()",
            { count: "exact" },
          )
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to);
        if (owner) query = query.eq("owner_id", owner);
        if (status) query = query.eq("is_active", status === "active");
        if (search) {
          // Use a second, empty embed so filtering by owner doesn't drop the
          // owner's label when the property itself matches.
          query = query
            .or(searchConditions(search, contactColumns), { referencedTable: "matched" })
            .or(searchConditions(search, ["name", "property_code", "city"]) + ",matched.not.is.null");
        }
        return query;
      },
      offset,
      limit,
    );

    const inventory = await loadInventory(admin, rows);
    const properties = rows.map((p) => {
      const account = toOne(p.owners);
      return {
        id: p.id,
        name: p.name,
        code: p.property_code,
        type: p.property_type,
        city: p.city,
        state: p.state,
        ownerId: p.owner_id,
        owner: account?.full_name,
        ...(account && maskedContact(account)),
        status: p.is_active ? "active" : "inactive",
        created: p.created_at,
        ...inventory.get(p.id),
      };
    });
    return NextResponse.json({ properties, total }, { headers });
  } catch {
    return NextResponse.json({ error: "Could not load the directory. Please retry." }, { status: 500 });
  }
}
