import { NextResponse } from "next/server";
import type { MessMenu } from "../../../../lib/food-mess";
import { requireMessProperty } from "../../../../lib/food-mess-owner";
import { listedMeals, messDates, summarizeChoices } from "../../../../lib/mess-choices";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { readAllPages } from "../../../../lib/supabase/read-all-pages";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const hostelId = params.get("hostel_id") ?? "";
  const access = await requireMessProperty(hostelId);
  if (access instanceof NextResponse) return access;
  const date = params.get("date");
  if (!date || !messDates().includes(date)) {
    return NextResponse.json({ error: "Choose a date in the next seven days." }, { status: 400 });
  }

  const admin = createAdminClient();
  // A left join includes non-responders in the total, without exposing their names.
  const residents = admin.from("tenants")
    .select("id, full_name, mess_choices(meal, attending)")
    .eq("hostel_id", hostelId)
    .eq("status", "active")
    .is("deleted_at", null)
    .eq("mess_choices.hostel_id", hostelId)
    .eq("mess_choices.meal_date", date)
    .order("id");

  try {
    const [rows, { data, error }] = await Promise.all([
      readAllPages((from, to) => residents.range(from, to)),
      admin.from("mess_menus").select("menu").eq("hostel_id", hostelId)
        .eq("is_published", true).maybeSingle<{ menu: MessMenu }>(),
    ]);
    if (error) throw error;
    return NextResponse.json(summarizeChoices(rows, data ? listedMeals(data.menu, date) : []), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Could not load meal responses." }, { status: 500 });
  }
}
