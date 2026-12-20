import { NextResponse } from "next/server";
import { z } from "zod";
import { messMenuSchema, type MessMenuRow } from "../../../lib/food-mess";
import { requireMessProperty, requireOwner } from "../../../lib/food-mess-owner";
import { createAdminClient } from "../../../lib/supabase/admin";

const saveSchema = z.object({
  hostel_id: z.uuid("Invalid property."),
  menu: messMenuSchema,
  is_published: z.boolean(),
});

const menuColumns = "hostel_id, menu, is_published, updated_at";

export async function GET() {
  const owner = await requireOwner();
  if (owner instanceof NextResponse) return owner;

  // Include properties that don't have a menu yet.
  const { data, error } = await createAdminClient()
    .from("hostels")
    .select(`id, name, city, mess_menus(${menuColumns})`)
    .eq("owner_id", owner.id)
    .order("name")
    .order("id");

  if (error) {
    return NextResponse.json({ error: "Could not load mess menus." }, { status: 500 });
  }

  return NextResponse.json({
    hostels: data.map(({ id, name, city }) => ({ id, name, city })),
    menus: data.flatMap(({ mess_menus }) => mess_menus ?? []),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(request: Request) {
  const parsed = saveSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const owner = await requireMessProperty(parsed.data.hostel_id);
  if (owner instanceof NextResponse) return owner;

  const { data: menu, error } = await createAdminClient()
    .from("mess_menus")
    .upsert(parsed.data, { onConflict: "hostel_id" })
    .select(menuColumns)
    .single<MessMenuRow>();

  if (error) {
    return NextResponse.json({ error: "Could not save the mess menu." }, { status: 500 });
  }
  return NextResponse.json({ menu });
}
