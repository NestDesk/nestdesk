import { z } from "zod";
import { toIndianDateString } from "./date";

export const weekdays = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
] as const;
export const meals = ["Breakfast", "Lunch", "Snacks", "Dinner"] as const;
export type Weekday = typeof weekdays[number];
export type Meal = typeof meals[number];

export const menuLimits = { items: 500, timing: 60, location: 160, notes: 1500 };

type MealList = Record<Meal, string>;

export function hasDishes(day: MealList) {
  return meals.some((meal) => day[meal].trim() !== "");
}

const mealKey = z.enum(meals);
export const messMenuSchema = z.object({
  days: z.record(z.enum(weekdays), z.record(mealKey, z.string().trim().max(menuLimits.items))),
  timings: z.record(mealKey, z.string().trim().max(menuLimits.timing)),
  location: z.string().trim().max(menuLimits.location),
  notes: z.string().trim().max(menuLimits.notes),
}).refine((menu) => weekdays.some((day) => hasDishes(menu.days[day])), {
  message: "Add at least one food item to the weekly menu.",
});

export type MessMenu = z.infer<typeof messMenuSchema>;
export type MessMenuRow = {
  hostel_id: string;
  menu: MessMenu;
  is_published: boolean;
  updated_at: string;
};

function emptyMeals(): MealList {
  return { Breakfast: "", Lunch: "", Snacks: "", Dinner: "" };
}

export function createEmptyMenu(): MessMenu {
  const days = Object.fromEntries(weekdays.map((day) => [day, emptyMeals()])) as MessMenu["days"];
  return { days, timings: emptyMeals(), location: "", notes: "" };
}

export function todayInIndia(date = new Date()): Weekday {
  const sundayFirst = new Date(toIndianDateString(date)).getUTCDay();
  return weekdays[(sundayFirst + 6) % 7];
}
