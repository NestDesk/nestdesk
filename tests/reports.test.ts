import assert from "node:assert/strict";
import test from "node:test";
import { csvText } from "../src/lib/reports/exportUtils";
import {
  chartPeriods, intervalsFor, previousRange, reportPresets, reportRange, shiftDate, validReportRange,
} from "../src/lib/reports/period";
import { emptyDay, portfolioReport, summarizeDues, summarizeTickets } from "../src/lib/reports/portfolio";
import { outstandingRent, roomReport, type ReportRoom, type Resident } from "../src/lib/reports/residents";
import { activitySeries, chartScale } from "../src/lib/reports/series";

const property = { id: "north", name: "North", city: "Pune", is_active: true, property_code: null };
const second = { ...property, id: "south", name: "South" };
const names = new Map([[property.id, property.name]]);
const range = { startDate: "2024-02-28", endDate: "2024-03-01" };

function resident(id: string, overrides: Partial<Resident> = {}): Resident {
  return {
    id, full_name: id, hostel_id: property.id, room_id: null, phone: null, status: "active",
    join_date: null, rent_start_date: "2024-02-01", move_out_date: null, agreed_rent_amount: 2900,
    ...overrides,
  };
}

function room(id: string, overrides: Partial<ReportRoom> = {}): ReportRoom {
  return {
    id, room_number: id, floor_id: "floor", floor_name: "First", hostel_id: property.id,
    capacity: 2, status: "vacant", ...overrides,
  };
}

test("presets and partial ranges use inclusive dates across leap days and year boundaries", () => {
  assert.deepEqual(reportRange({}, "2024-03-01"), { startDate: "2024-02-01", endDate: "2024-03-01" });
  assert.deepEqual(reportRange({ endDate: "2024-01-01" }, "2026-12-19"), {
    startDate: "2023-12-03", endDate: "2024-01-01",
  });
  assert.deepEqual(previousRange(range), { startDate: "2024-02-25", endDate: "2024-02-27" });
  assert.deepEqual(previousRange({ startDate: "2025-01-01", endDate: "2025-01-01" }), {
    startDate: "2024-12-31", endDate: "2024-12-31",
  });
  const lastMonth = reportPresets("2024-03-21").find(({ label }) => label === "Last month");
  assert.equal(lastMonth?.endDate, "2024-02-29");
  assert.equal(reportPresets("2025-01-12").find(({ label }) => label === "Last month")?.startDate, "2024-12-01");
  assert.ok(reportPresets("2024-02-29").every(validReportRange));
});

test("invalid dates, reversed periods and more than ten years are rejected", () => {
  assert.ok(validReportRange({ startDate: "2016-01-01", endDate: "2025-12-31" }));
  for (const dates of [
    { startDate: "2016-01-01", endDate: "2026-01-01" }, { startDate: "2025-02-29", endDate: "2025-03-01" },
    { startDate: "2025-10-01", endDate: "2025-09-30" }, { startDate: "2025-3-3", endDate: "2025-03-31" },
    reportRange({ endDate: "not-a-date" }, "2024-03-01"), reportRange({ startDate: "2000-01-01" }, "2024-03-01"),
  ]) assert.equal(validReportRange(dates), false);
});

test("charts keep zero-activity dates, clamp partial weeks and months, and reconcile net cash", () => {
  const days = [
    { ...emptyDay(), date: "2024-03-01", paid: 12.40, moveOuts: 2 },
    { ...emptyDay(), date: "2024-02-27", income: 100 },
    { ...emptyDay(), date: "2024-02-28", income: 12.10, unpaid: 0.25, requests: 1 },
    { ...emptyDay(), date: "2024-03-02", paid: 123 },
  ];
  const daily = activitySeries(days, range, "day");
  assert.deepEqual(daily.map(({ startDate, net }) => [startDate, net]), [
    ["2024-02-28", 12.1], ["2024-02-29", 0], ["2024-03-01", -12.4],
  ]);
  const [week] = activitySeries(days, range, "week");
  assert.deepEqual(week, { ...emptyDay(), ...range, income: 12.10, paid: 12.40, unpaid: 0.25, net: -0.30, requests: 1, moveOuts: 2 });
  assert.deepEqual(chartPeriods({ ...range, endDate: "2024-03-06" }, "week"), [
    { startDate: "2024-02-28", endDate: "2024-03-05" }, { startDate: "2024-03-06", endDate: "2024-03-06" },
  ]);
  const longer = { startDate: "2023-12-31", endDate: "2024-03-01" };
  const monthly = activitySeries(days, longer, "month");
  assert.equal(monthly[0].startDate, longer.startDate);
  assert.equal(monthly[1].net, 0);
  assert.equal(monthly[2].endDate, "2024-02-29");
  assert.equal(monthly[3].endDate, longer.endDate);
  assert.deepEqual(intervalsFor(longer), ["day", "week", "month"]);
  assert.deepEqual(intervalsFor({ ...longer, endDate: "2026-01-01" }), ["month"]);
  const { ticks, position } = chartScale([-12.4, 12.1], true);
  assert.ok(ticks.includes(0) && position(-12.4) <= 100 && position(12.1) >= 0);
  assert.ok(chartScale([0, 1, 9], false).ticks.every(Number.isInteger));
  assert.deepEqual(chartScale([0.1], true).ticks, [0.1, 0.05, 0]);
});

test("portfolio separates paid cash from bills, comparison dates and unrelated properties", () => {
  const report = portfolioReport([property, second], range);
  const payment = { hostel_id: property.id, paid_on: range.startDate, amount: 80.1, method: "cash" };
  report.recordPayment(payment);
  report.recordPayment({ ...payment, amount: 0.2, hostel_id: second.id, paid_on: range.endDate });
  report.recordPayment({ ...payment, amount: 95, paid_on: "2024-02-25" });
  report.recordPayment({ ...payment, paid_on: "2024-02-24" });
  report.recordPayment({ ...payment, paid_on: "2024-03-02" });
  report.recordPayment({ ...payment, hostel_id: "other" });
  const bill = { hostel_id: property.id, expense_date: range.endDate, amount: 10.29, category: "water", status: "paid" as const };
  report.recordExpense(bill);
  report.recordExpense({ ...bill, amount: 25.10, status: "pending" });
  report.recordExpense({ ...bill, amount: 0.20, status: "disputed", category: "gas" });
  report.recordExpense({ ...bill, expense_date: "2024-02-27" });
  report.recordExpense({ ...bill, expense_date: "2024-02-27", status: "pending" });
  report.recordExpense({ ...bill, hostel_id: "other" });
  const housing = roomReport(new Map(), [], names, range, range.endDate);
  const ticket = { hostel_id: property.id, status: "open", raised: range.startDate, elapsedDays: 1 };
  const tickets = [ticket, { ...ticket, hostel_id: "other" }, { ...ticket, raised: "2024-03-02" }];
  const summary = report.summary(housing, [], tickets);
  assert.deepEqual(summary, report.summary(housing, [], tickets));
  assert.deepEqual(summary.previous, { income: 95, paid: 10.29 });
  assert.equal(summary.totals.income, 80.3);
  assert.equal(summary.totals.paid, 10.29);
  assert.deepEqual(summary.expenses.all, { amount: 35.59, count: 3 });
  assert.deepEqual(summary.methods, [{ key: "cash", count: 2, value: 80.3 }]);
  assert.deepEqual(summary.categories[0], { key: "water", count: 2, value: 35.39 });
  assert.deepEqual(summary.performance.map((row) => [row.income, row.paid, row.open]), [[80.1, 10.29, 1], [0.2, 0, 0]]);
  assert.equal(summary.activity[1].unpaid, 25.3);
  assert.equal(summary.maintenance.total, 1);
  assert.equal(summary.totals.requests, 1);
  assert.equal(summary.floors.length, 0);
});

test("capacity excludes inactive rooms, caps assignments and blocks only unfilled maintenance beds", () => {
  const rooms = [room("1"), room("2", { status: "maintenance", capacity: 3 }), room("3", { status: "inactive" }),
    room("4"), room("5", { hostel_id: "other" })];
  const residents = ["1", "1", "1", "2", "3", "4"].map((room_id, index) => resident(String(index), { room_id }));
  const housing = roomReport(new Map(rooms.map((unit) => [unit.id, unit])), residents, names, range, range.endDate);
  const summary = portfolioReport([property], range).summary(housing, [], []);
  const { totalBeds, occupiedBeds, availableBeds, blockedBeds, inactiveRooms } = summary.totals;
  assert.deepEqual([totalBeds, occupiedBeds, availableBeds, blockedBeds, inactiveRooms], [7, 4, 1, 2, 1]);
  assert.equal(occupiedBeds + availableBeds + blockedBeds, totalBeds);
  assert.equal(summary.floors[0].totalRooms, 4);
  assert.equal(summary.floors[0].occupiedBeds, occupiedBeds);
  assert.equal(summary.performance[0].availableBeds, availableBeds);
});

test("arrivals and departures include former tenants without rooms, not applications or other properties", () => {
  const applications = ["pending", "rejected"].map((status) => resident(status, { status, join_date: range.startDate }));
  const housing = roomReport(new Map(), [
    ...applications, resident("former", { status: "moved_out", join_date: range.startDate, move_out_date: range.endDate }),
    resident("rent-start-only", { rent_start_date: "2024-02-29" }), resident("other", { hostel_id: "other", join_date: range.startDate }),
  ], names, range, range.endDate);
  assert.deepEqual(housing.movements.map(({ tenant_name, event, stay_days }) => [tenant_name, event, stay_days]), [
    ["former", "move_out", 2], ["rent-start-only", "move_in", null], ["former", "move_in", null],
  ]);
  assert.equal(housing.active, 1);
  assert.equal(housing.pending, 1);
  const summary = portfolioReport([property], range).summary(housing, [], []);
  assert.deepEqual([summary.totals.moveIns, summary.totals.moveOuts], [2, 1]);
});

test("rent starts after paid coverage and accrues through today only for eligible residents", () => {
  const rows = outstandingRent([
    resident("partial"), resident("covered"), resident("not-started", { rent_start_date: "2024-03-01" }),
    resident("former", { status: "moved_out" }), resident("other", { hostel_id: "other" }),
    resident("rejoined", { rent_start_date: "2024-02-29" }), resident("unset", { agreed_rent_amount: null }),
  ], new Map(), names, new Map([
    ["partial", { covered_till: "2024-02-26", disputed: true }], ["covered", { covered_till: "2024-02-29", disputed: false }],
    ["rejoined", { covered_till: "2023-01-01", disputed: false }],
  ]), "2024-02-29");
  assert.deepEqual(rows.map((row) => [row.id, row.pending_from, row.amount, row.status]), [
    ["partial", "2024-02-27", 300, "disputed"], ["rejoined", "2024-02-29", 100, "pending"],
  ]);
  assert.equal(summarizeDues(rows).disputed, 300);
  assert.equal(summarizeDues(rows).totalOverdue, 400);
});

test("rent age bands classify each account once at the 30, 60 and 90 day boundaries", () => {
  const today = "2024-06-30";
  const tenants = [0, 30, 31, 60, 61, 90, 91].map((age) => resident(String(age), { rent_start_date: shiftDate(today, -age) }));
  const rows = outstandingRent(tenants, new Map(), names, new Map(), today);
  const summary = summarizeDues(rows);
  assert.deepEqual(summary.buckets.map(({ count }) => count), [2, 2, 2, 1]);
  const portfolio = portfolioReport([property], range).summary(roomReport(new Map(), tenants, names, range, today), rows, []);
  assert.equal(portfolio.totals.outstanding, summary.totalOverdue);
  assert.equal(portfolio.performance[0].tenantsOwing, tenants.length);
});

test("resolution time counts completed, closed and resolved requests only", () => {
  const tickets = ["completed", "resolved", "closed", "in_progress", "open", "rejected"].map((status, index) => ({
    status, hostel_id: property.id, raised: range.startDate, elapsedDays: index + 0.5,
  }));
  const { total, completed, open, rejected, avgResolutionDays } = summarizeTickets(tickets);
  assert.deepEqual([total, completed, open, rejected, avgResolutionDays], [6, 3, 2, 1, 1.5]);
  assert.equal(summarizeTickets([]).avgResolutionDays, 0);
});

test("CSV preserves multiline text and negative numbers without executing text as formulas", () => {
  assert.equal(csvText([{ Tenant: 'North, "One"\nRoom', Amount: -12.25, Notes: ' =1+2', Phone: '+910000000000' }]),
    `"Tenant","Amount","Notes","Phone"\r\n"North, ""One""\nRoom",-12.25,"' =1+2","'+910000000000"`);
  assert.equal(csvText([]), "");
});
