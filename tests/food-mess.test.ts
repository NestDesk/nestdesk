import assert from "node:assert/strict";
import test from "node:test";
import { accumulateExpenses, emptyExpenseTotals } from "../src/lib/expenses";
import { createEmptyMenu, menuLimits, messMenuSchema, todayInIndia } from "../src/lib/food-mess";
import { costPerServing, portionsSchema, serviceTotals } from "../src/lib/mess-service";

test("weekly menus keep days and timings independent, trim text and require a dish", () => {
  const menu = createEmptyMenu();
  menu.days.Monday.Lunch = "  ";
  menu.timings.Lunch = " 12 – 2 pm ";
  menu.notes = "Open on holidays";
  assert.equal(messMenuSchema.safeParse(menu).success, false);
  menu.days.Tuesday.Lunch = " Rajma, rice\nCurd ";
  const result = messMenuSchema.parse(menu);
  assert.equal(result.days.Monday.Lunch, "");
  assert.equal(result.days.Tuesday.Lunch, "Rajma, rice\nCurd");
  assert.equal(result.timings.Lunch, "12 – 2 pm");
  assert.equal(createEmptyMenu().days.Tuesday.Lunch, "");
  assert.equal(messMenuSchema.safeParse({ ...menu, days: { Tuesday: menu.days.Tuesday } }).success, false);
  assert.equal(messMenuSchema.safeParse({ ...menu, notes: "x".repeat(menuLimits.notes + 1) }).success, false);
  menu.days.Monday.Dinner = "x".repeat(menuLimits.items + 1);
  assert.equal(messMenuSchema.safeParse(menu).success, false);
});

test("the weekly menu rolls over at midnight in India", () => {
  assert.equal(todayInIndia(new Date("2026-12-20T18:29:59Z")), "Sunday");
  assert.equal(todayInIndia(new Date("2026-12-20T18:30:00Z")), "Monday");
});

test("the serving log rejects impossible counts and totals actual portions across dates", () => {
  const portions = {
    Breakfast: { prepared: 20, served: 17 }, Lunch: { prepared: 5, served: 5 },
    Snacks: { prepared: 0, served: 0 }, Dinner: { prepared: 10, served: 9 },
  };
  for (const served of [21, -1, 0.5]) {
    assert.equal(portionsSchema.safeParse({ ...portions, Breakfast: { prepared: 20, served } }).success, false);
  }
  const days = ["2026-12-20", "2026-12-19"].map((service_date) => ({
    service_date, portions: portionsSchema.parse(portions),
  }));
  assert.deepEqual(serviceTotals(days), { prepared: 70, served: 62, surplus: 8 });
});

test("cost per serving uses paid and pending bills only and never invents a zero cost", () => {
  const totals = accumulateExpenses(emptyExpenseTotals(), [{ status: "disputed", amount: 500 }]);
  assert.equal(costPerServing(totals, 20), null);
  accumulateExpenses(totals, [{ status: "pending", amount: 10.15 }, { status: "paid", amount: 25.50 }]);
  assert.equal(costPerServing(totals, 0), null);
  assert.equal(costPerServing(totals, 2), 17.83);
});
