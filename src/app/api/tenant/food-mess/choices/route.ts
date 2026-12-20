import { NextResponse } from "next/server";
import { z } from "zod";
import { meals } from "../../../../../lib/food-mess";
import { getTenantMessContext } from "../../../../../lib/food-mess-tenant";
import { listedMeals, messDates, type MealChoice } from "../../../../../lib/mess-choices";

async function mealContext() {
  const context = await getTenantMessContext();
  if (context instanceof NextResponse) return context;
  if (context.state === "inactive") {
    return NextResponse.json({ error: "An active stay is required." }, { status: 403 });
  }
  if (context.state === "unavailable") {
    return NextResponse.json({ error: "Food/Mess is unavailable at this property.", unavailable: true }, { status: 403 });
  }
  if (!context.menu) return NextResponse.json({ error: "This menu is no longer available." }, { status: 404 });
  return { admin: context.admin, stay: context.stay, menu: context.menu.menu, dates: messDates() };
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
