import assert from "node:assert/strict";
import test from "node:test";
import {
  accumulateExpenses, emptyExpenseTotals, EXPENSE_CATEGORIES, expenseCategoriesForRequest,
  expenseGroups, expenseMutationUrl, formatExpenseAmount, nextRecurringDate, type ExpenseDay,
} from "../src/lib/expenses";
import { buildExpenseReport } from "../src/lib/expense-report";

const days: ExpenseDay[] = [
  { hostel_id: "a", hostel_name: "A", category: "water", expense_date: "2026-12-01", status: "paid", count: 2, amount: 200.10 },
  { hostel_id: "a", hostel_name: "A", category: "gas", expense_date: "2026-12-03", status: "pending", count: 1, amount: 45.20 },
  { hostel_id: "b", hostel_name: "B", category: "water", expense_date: "2026-12-03", status: "disputed", count: 1, amount: 30.15 },
];

test("regular expenses exclude every current and legacy food bill; only explicit mess requests see them", () => {
  const regular = expenseCategoriesForRequest(new URLSearchParams());
  const food = expenseCategoriesForRequest(new URLSearchParams("category_group=mess"));
  assert.ok(regular && food);
  assert.deepEqual([...food].sort(), [
    "kitchen_supplies", "mess_catering", "mess_fuel", "mess_groceries", "mess_staff", "mess_supplies",
  ]);
  assert.equal(expenseCategoriesForRequest(new URLSearchParams("category_group=unknown")), null);
  assert.equal(regular.includes("gas"), true);
  assert.equal(regular.includes("staff_salary"), true);
  assert.equal(regular.some((category) => food.includes(category)), false);
  assert.equal(expenseGroups.mess.current.includes("kitchen_supplies"), false);
  assert.deepEqual([...regular, ...food].sort(), [...EXPENSE_CATEGORIES].sort());
  for (const group of ["property", "mess"] as const) {
    for (const id of [undefined, "bill-id"]) {
      const url = new URL(expenseMutationUrl(group, id), "https://example.com");
      assert.equal(url.pathname, id ? "/api/expenses/bill-id" : "/api/expenses");
      assert.deepEqual(expenseCategoriesForRequest(url.searchParams), expenseGroups[group].all);
    }
  }
});

test("food and property expenses reconcile to the financial report exactly once", () => {
  const rows: ExpenseDay[] = [
    ...days,
    { ...days[0], category: "kitchen_supplies", amount: 11.05 },
    { ...days[1], category: "mess_groceries", amount: 322.25 },
    { ...days[2], category: "mess_catering", amount: 15.80 },
  ];
  const totals = (items: ExpenseDay[]) => accumulateExpenses(emptyExpenseTotals(), items);
  const food = totals(rows.filter((row) => expenseGroups.mess.all.includes(row.category)));
  const property = totals(rows.filter((row) => expenseGroups.property.all.includes(row.category)));
  assert.deepEqual(food.all, { count: 4, amount: 349.10 });
  assert.deepEqual(property, totals(days));
  const report = totals(rows);
  for (const bucket of ["all", "paid", "pending", "disputed"] as const) {
    assert.equal(food[bucket].count + property[bucket].count, report[bucket].count);
    assert.equal(Math.round((food[bucket].amount + property[bucket].amount) * 100), Math.round(report[bucket].amount * 100));
  }
});

test("status filters count individual expenses across pages and summary groups, retaining paise", () => {
  const totals = emptyExpenseTotals();
  accumulateExpenses(totals, days.slice(0, 1));
  accumulateExpenses(totals, days.slice(1));
  assert.deepEqual(totals, {
    all: { count: 4, amount: 275.45 }, paid: { count: 2, amount: 200.10 },
    pending: { count: 1, amount: 45.20 }, disputed: { count: 1, amount: 30.15 },
  });
  assert.equal(accumulateExpenses(totals, [{ status: "pending", amount: 0.10 }]).all.count, 5);
  assert.equal(formatExpenseAmount(123456.75), "₹1,23,456.75");
});

test("each property's trend starts at zero, even if its first bill is late in the period", () => {
  const report = buildExpenseReport(days, { from: "2026-12-01", to: "2026-12-04" });
  assert.deepEqual(report.trend.map(({ total }) => total), [200.10, 0, 75.35, 0]);
  assert.deepEqual(report.propertyTrends.map(({ totals }) => totals.map(({ total }) => total)), [
    [200.10, 0, 45.20, 0], [0, 0, 30.15, 0],
  ]);
  assert.deepEqual(report.categories, [{ id: "water", total: 230.25 }, { id: "gas", total: 45.20 }]);
  assert.deepEqual(report.properties.map(({ total }) => total), [245.30, 30.15]);
});

test("long and unbounded ranges use calendar buckets instead of filling years of daily points", () => {
  const all = { from: "", to: "" };
  const report = buildExpenseReport([...days, { ...days[0], expense_date: "2027-04-08" }], all);
  assert.equal(report.interval, "Monthly");
  assert.deepEqual(report.trend.map(({ total }) => total), [275.45, 0, 0, 0, 200.10]);
  assert.deepEqual(buildExpenseReport([], all).trend, []);
});

test("recurrence handles leap days, different month lengths and year boundaries", () => {
  assert.equal(nextRecurringDate("2026-12-31", "daily"), "2027-01-01");
  assert.equal(nextRecurringDate("2026-01-31", "monthly"), "2026-02-28");
  assert.equal(nextRecurringDate("2027-11-30", "quarterly"), "2028-02-29");
  assert.equal(nextRecurringDate("2028-02-29", "yearly"), "2029-02-28");
});
