import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMessProperty } from "../../../../lib/food-mess-owner";
import { adjustStock, isStockQuantity } from "../../../../lib/mess-stock";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { readAllPages } from "../../../../lib/supabase/read-all-pages";

const columns = "id, name, unit, quantity, reorder_at, updated_at";
const quantity = z.number().refine(isStockQuantity, "Enter a non-negative quantity with up to 3 decimals.");
const details = z.object({
  name: z.string().trim().min(1, "Enter an item name.").max(100),
  unit: z.string().trim().min(1, "Enter a unit.").max(20),
  quantity,
  reorder_at: quantity,
});
const version = { id: z.uuid(), updated_at: z.iso.datetime({ offset: true }) };
const changeSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), details }),
  z.object({ action: z.literal("edit"), ...version, details }),
  z.object({ action: z.literal("delete"), ...version }),
  z.object({ action: z.enum(["receive", "use"]), ...version, current: quantity, amount: quantity }),
]);

export async function GET(request: Request) {
  const hostelId = new URL(request.url).searchParams.get("hostel_id") ?? "";
  const owner = await requireMessProperty(hostelId);
  if (owner instanceof NextResponse) return owner;

  try {
    const query = createAdminClient().from("mess_stock").select(columns)
      .eq("hostel_id", hostelId).order("name").order("id");
    const items = await readAllPages((from, to) => query.range(from, to));
    return NextResponse.json({ items }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load kitchen stock." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const hostelId = new URL(request.url).searchParams.get("hostel_id") ?? "";
  const owner = await requireMessProperty(hostelId);
  if (owner instanceof NextResponse) return owner;

  const parsed = changeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const change = parsed.data;
  const stock = createAdminClient().from("mess_stock");
  let query;
  if (change.action === "add") {
    query = stock.insert({ ...change.details, hostel_id: hostelId });
  } else {
    if (change.action === "delete") {
      query = stock.delete();
    } else if (change.action === "edit") {
      query = stock.update(change.details);
    } else {
      const next = adjustStock(change.current, change.action, change.amount);
      if (next === null) {
        return NextResponse.json({ error: "Invalid amount or not enough stock." }, { status: 400 });
      }
      // Compare and set in one statement. A stale balance cannot overwrite another adjustment.
      query = stock.update({ quantity: next }).eq("quantity", change.current);
    }
    query = query.eq("hostel_id", hostelId).eq("id", change.id).eq("updated_at", change.updated_at);
  }

  const { data, error } = await query.select(columns).maybeSingle();
  if (error?.code === "23505") {
    return NextResponse.json({ error: "An item with this name already exists." }, { status: 409 });
  }
  if (error) return NextResponse.json({ error: "Could not save kitchen stock." }, { status: 500 });
  if (!data) {
    return NextResponse.json({ error: "Stock changed. Check the latest quantity and try again." }, { status: 412 });
  }
  return NextResponse.json({ item: data });
}
