import assert from "node:assert/strict";
import test from "node:test";
import { getMonthRange } from "../src/lib/date";
import { buildPaymentLedger, type LedgerTenant } from "../src/lib/payment-ledger";

const { from, to } = getMonthRange(0, "2026-12");
function tenant(id: string, overrides: Partial<LedgerTenant> = {}): LedgerTenant {
  return {
    id, full_name: id, hostel_id: "a", hostel_name: "A", room_number: "1",
    status: "active", agreed_rent_amount: 4000, join_date: "2026-12-18",
    rent_start_date: "2026-12-18", move_out_date: null, ...overrides,
  };
}

function payment(tenant_id: string, amount: number, paid_on = from) {
  return { tenant_id, hostel_id: "a", paid_on, amount };
}

test("only active tenants appear, even when a former tenant paid this month", async () => {
  async function* receipts() {
    yield [payment("former", 4000), payment("current", 4000, "2026-11-30")];
  }
  const rows = await buildPaymentLedger([
    tenant("former", { status: "moved_out", move_out_date: "2026-12-19" }),
    tenant("waiting", { status: "pending" }),
    tenant("rejected", { status: "rejected" }),
    tenant("current"),
  ], receipts(), from, to);
  assert.deepEqual(rows.map(({ id, rent, received, pending }) => [id, rent, received, pending]), [
    ["current", 4000, 0, 4000],
  ]);
});

test("full agreed rent less this month's confirmed receipts, without proration or negative dues", async () => {
  async function* receipts() {
    yield [payment("partial", 1000.10, from), payment("full", 4000), payment("extra", 4500)];
    yield [payment("partial", 200.15, to), payment("partial", 900, "2027-01-01")];
    yield [{ ...payment("partial", 700), hostel_id: "other" }];
  }
  const rows = await buildPaymentLedger([
    tenant("partial", { room_number: "10" }),
    tenant("full", { room_number: "2" }),
    tenant("extra", { room_number: "3" }),
    tenant("unset", { room_number: null, agreed_rent_amount: null }),
  ], receipts(), from, to);
  assert.deepEqual(rows.map(({ id, rent, received, pending }) => [id, rent, received, pending]), [
    ["full", 4000, 4000, 0],
    ["extra", 4000, 4500, 0],
    ["partial", 4000, 1200.25, 2799.75],
    ["unset", null, 0, null],
  ]);
});
