import { NextResponse } from "next/server";
import { z } from "zod";
import { getMonthRange, toIndianDateString } from "../../../../lib/date";
import { requireMessProperty } from "../../../../lib/food-mess-owner";
import { portionsSchema, type ServiceDay } from "../../../../lib/mess-service";
import { createAdminClient } from "../../../../lib/supabase/admin";

const columns = "service_date, portions";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const hostelId = params.get("hostel_id") ?? "";
  const owner = await requireMessProperty(hostelId);
  if (owner instanceof NextResponse) return owner;
  const date = params.get("date");
  if (!date || !z.iso.date().safeParse(date).success) {
    return NextResponse.json({ error: "Invalid service date." }, { status: 400 });
  }
  const { from, to } = getMonthRange(0, date.slice(0, 7));
  const { data, error } = await createAdminClient().from("mess_service")
    .select(columns).eq("hostel_id", hostelId)
    .gte("service_date", from).lte("service_date", to).order("service_date", { ascending: false })
    .returns<ServiceDay[]>();
  if (error) return NextResponse.json({ error: "Could not load servings." }, { status: 500 });
  return NextResponse.json({ days: data }, { headers: { "Cache-Control": "private, no-store" } });
}

const serviceSchema = z.object({
  hostel_id: z.uuid(),
  service_date: z.iso.date().refine((value) => value <= toIndianDateString(), "Choose today or an earlier date."),
  portions: portionsSchema,
});

export async function PUT(request: Request) {
  const parsed = serviceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const owner = await requireMessProperty(parsed.data.hostel_id);
  if (owner instanceof NextResponse) return owner;

  const { data, error } = await createAdminClient().from("mess_service")
    .upsert(parsed.data, { onConflict: "hostel_id,service_date" })
    .select(columns).single<ServiceDay>();
  if (error) return NextResponse.json({ error: "Could not save servings." }, { status: 500 });
  return NextResponse.json({ day: data });
}
