import assert from "node:assert/strict";
import test from "node:test";
import { createEmptyMenu } from "../src/lib/food-mess";
import { listedMeals, messDates, summarizeChoices } from "../src/lib/mess-choices";

test("meal choices run from today through six more calendar dates, including year-end", () => {
  assert.deepEqual(messDates("2026-12-29"), [
    "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04",
  ]);
  assert.equal(messDates("2028-02-28")[1], "2028-02-29");
});

test("a choice can only be made for a meal offered on that date's weekday", () => {
  const menu = createEmptyMenu();
  menu.days.Monday.Breakfast = "Idli";
  menu.days.Monday.Snacks = "  ";
  menu.days.Sunday.Dinner = "Dal";
  assert.deepEqual(listedMeals(menu, "2026-12-20"), ["Dinner"]);
  assert.deepEqual(listedMeals(menu, "2026-12-21"), ["Breakfast"]);
  assert.deepEqual(listedMeals(menu, "2026-12-22"), []);
});

test("meal counts retain non-responders in the total without listing them or removed meals", () => {
  const summary = summarizeChoices([
    { id: "1", full_name: "A", mess_choices: [
      { meal: "Lunch", attending: true }, { meal: "Dinner", attending: false },
    ] },
    { id: "2", full_name: "B", mess_choices: [] },
    { id: "3", full_name: "C", mess_choices: [{ meal: "Snacks", attending: true }] },
  ], ["Lunch", "Dinner"]);
  assert.deepEqual(summary, {
    active: 3, responses: [{ id: "1", name: "A", attending: ["Lunch"], skipping: ["Dinner"] }],
  });
});
