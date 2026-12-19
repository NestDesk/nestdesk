import assert from "node:assert/strict";
import test from "node:test";
import { maintenanceMonth, stayBalances, type Stay } from "../src/lib/tenant-stay";

const stay: Stay = {
  id: "resident",
  status: "active",
  join_date: "2024-01-01",
  rent_start_date: "2024-01-16",
  move_out_date: null,
  agreed_rent_amount: 3100,
};

test("dashboard carries earlier rent into both balances and prorates leap February", () => {
  const amounts = stayBalances(stay, null, "2024-02-14");
  assert.equal(amounts?.balance.pendingFrom, "2024-01-16");
  assert.equal(amounts?.balance.pendingAmount, 3096.55);
  assert.equal(amounts?.period.pendingTo, "2024-02-29");
  assert.equal(amounts?.period.pendingAmount, 4700);
});

test("payments cover their end day; future days only affect the month-end figure", () => {
  const amounts = stayBalances(stay, "2024-01-20", "2024-01-20");
  assert.equal(amounts?.balance.pendingAmount, 0);
  assert.equal(amounts?.period.pendingFrom, "2024-01-21");
  assert.equal(amounts?.period.pendingAmount, 1100);
  assert.equal(stayBalances(stay, "2024-01-31", "2024-01-20")?.period.pendingAmount, 0);
});

test("final balances stop at move-out; incomplete and unapproved stays never show fabricated dues", () => {
  const former = { ...stay, status: "moved_out", move_out_date: "2024-01-19" };
  const amounts = stayBalances(former, null, "2024-03-15");
  assert.equal(amounts?.balance.pendingAmount, 400);
  assert.equal(amounts?.period.pendingTo, "2024-01-19");
  for (const status of ["pending", "rejected", "moved_out"]) {
    assert.equal(stayBalances({ ...stay, status }, null, "2024-03-15"), null);
  }
  assert.equal(stayBalances({ ...stay, agreed_rent_amount: null }, null, "2024-03-15"), null);
});

test("maintenance uses an exclusive end at midnight in India across the year boundary", () => {
  const { monthStart, monthEnd } = maintenanceMonth("2026-12-31");
  assert.equal(new Date(monthStart).toISOString(), "2026-11-30T18:30:00.000Z");
  assert.equal(new Date(monthEnd).toISOString(), "2026-12-31T18:30:00.000Z");
});
