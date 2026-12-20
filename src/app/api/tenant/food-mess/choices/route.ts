import { NextResponse } from "next/server";
import { z } from "zod";
import { meals, type MessMenu } from "../../../../../lib/food-mess";
import { listedMeals, messDates, type MealChoice } from "../../../../../lib/mess-choices";
import { createAdminClient } from "../../../../../lib/supabase/admin";
import { getAuthenticatedUser } from "../../../../../lib/supabase/server";

async function mealContext() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const admin = createAdminClient();
  const { data: tenant, error } = await admin.from("tenants").select("id, hostel_id")
    .eq("auth_user_id", user.id).eq("status", "active").is("deleted_at", null).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not verify your stay." }, { status: 500 });
  if (!tenant) return NextResponse.json({ error: "An active stay is required." }, { status: 403 });

  const { data, error: menuError } = await admin.from("mess_menus").select("menu")
    .eq("hostel_id", tenant.hostel_id).eq("is_published", true).maybeSingle<{ menu: MessMenu }>();
  if (menuError) return NextResponse.json({ error: "Could not load the menu." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "This menu is no longer available." }, { status: 404 });
  return {
    admin, menu: data.menu, dates: messDates(),
    stay: { tenant_id: tenant.id, hostel_id: tenant.hostel_id },
  };
}

export async function GET() {
  const context = await mealContext();
  if (context instanceof NextResponse) return context;
  const { admin, stay, dates, menu } = context;
  const { data, error } = await admin.from("mess_choices").select("meal_date, meal, attending")
    .match(stay).in("meal_date", dates).returns<MealChoice[]>();
  if (error) return NextResponse.json({ error: "Could not load your meal choices." }, { status: 500 });

  const choices = data.filter(({ meal_date, meal }) => listedMeals(menu, meal_date).includes(meal));
  return NextResponse.json({ choices }, { headers: { "Cache-Control": "private, no-store" } });
}

const choiceSchema = z.strictObject({
  meal_date: z.iso.date(),
  meal: z.enum(meals),
  attending: z.boolean().nullable(),
});

export async function PUT(request: Request) {
  const context = await mealContext();
  if (context instanceof NextResponse) return context;
  const { admin, stay, dates, menu } = context;
  const parsed = choiceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !dates.includes(parsed.data.meal_date)) {
    return NextResponse.json({ error: "Choose a meal in the next seven days." }, { status: 400 });
  }

  const { meal_date, meal, attending } = parsed.data;
  if (!listedMeals(menu, meal_date).includes(meal)) {
    return NextResponse.json({ error: "This meal is no longer listed. Refresh the menu." }, { status: 409 });
  }

  const key = { ...stay, meal_date, meal };
  const table = admin.from("mess_choices");
  const { error } = attending === null
    ? await table.delete().match(key)
    : await table.upsert({ ...key, attending });
  if (error) return NextResponse.json({ error: "Could not save your meal choice." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
