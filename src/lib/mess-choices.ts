import { toIndianDateString } from "./date";
import { meals, todayInIndia, type Meal, type MessMenu } from "./food-mess";

export type MealChoice = { meal_date: string; meal: Meal; attending: boolean };
export type MessChoices = {
  active: number;
  responses: { id: string; name: string; attending: Meal[]; skipping: Meal[] }[];
};

// The menu repeats, but a response applies to one calendar date in India.
export function messDates(today = toIndianDateString()) {
  const start = new Date(today);
  return Array.from({ length: 7 }, (_, index) =>
    new Date(start.getTime() + index * 86_400_000).toISOString().slice(0, 10),
  );
}

export function listedMeals(menu: MessMenu, date: string) {
  const day = todayInIndia(new Date(date));
  return meals.filter((meal) => menu.days[day][meal].trim());
}

type Resident = {
  id: string;
  full_name: string;
  mess_choices: Pick<MealChoice, "meal" | "attending">[];
};

export function summarizeChoices(residents: Resident[], listed: Meal[]): MessChoices {
  const responses: MessChoices["responses"] = [];
  for (const { id, full_name, mess_choices } of residents) {
    const attending: Meal[] = [];
    const skipping: Meal[] = [];
    for (const choice of mess_choices) {
      if (!listed.includes(choice.meal)) continue;
      (choice.attending ? attending : skipping).push(choice.meal);
    }
    if (attending.length || skipping.length) {
      responses.push({ id, name: full_name, attending, skipping });
    }
  }
  return { active: residents.length, responses };
}
