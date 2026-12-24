import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { activationRows, activityPeriod, cohortRange, summarizeActivation } from "../src/lib/admin/metrics";
import { loadOverview } from "../src/lib/admin/overview";
import { reconcileBilling } from "../src/lib/admin/billing";

test("receipt dates use IST and signup cohorts only include complete seven-day windows", () => {
  const midnight = new Date("2026-12-31T18:30:00Z");
  assert.deepEqual(activityPeriod(undefined, midnight), {
    start: "2027-01-01",
    end: "2027-01-01",
    filter: "month",
  });
  assert.equal(activityPeriod("7", midnight).start, "2026-12-26");
  assert.deepEqual(cohortRange(midnight), {
    from: "2026-11-25",
    through: "2026-12-24",
    before: "2026-12-25",
  });
});

test("owner activation is deduplicated, time-bound and distinguishes missing evidence", () => {
  const owners = ["a", "b", "c", "d"].map((id) => ({
    id,
    full_name: id,
    created_at: "2026-11-01T06:00:00Z",
  }));
  const rows = activationRows(
    owners,
    [{ id: "p", owner_id: "a", is_active: true }],
    [{ id: "r", hostel_id: "p", capacity: 5, status: "maintenance" }],
    [
      { owner_id: "a", first_activated_at: "2026-11-09T06:00:00Z", status: "active" },
      { owner_id: "a", first_activated_at: "2026-11-08T06:00:00Z", status: "moved_out" },
      { owner_id: "b", first_activated_at: "2026-11-08T06:00:01Z", status: "active" },
      { owner_id: "c", first_activated_at: null, status: "active" },
    ],
  );
  assert.deepEqual(summarizeActivation(rows), {
    total: 4,
    eligible: 3,
    activated: 1,
    unknown: 1,
    missed: 2,
    property: 1,
    inventory: 0,
    rate: 33,
  });
  assert.equal(summarizeActivation([]).rate, null);
});

test("company receipts require uniquely matched cash; credits, duplicates and captured reviews stay separate", () => {
  const at = "2026-12-01T00:00:00+05:30",
    now = Date.parse(at);
  const order = {
    id: "paid",
    owner_id: "owner",
    created_at: at,
    updated_at: at,
    amount_paise: 65000,
    status: "paid",
    plan: "micro",
    razorpay_payment_id: "pay",
    review: null,
    previousCredit: null,
    applied: "29900",
  };
  const term = {
    id: "term",
    owner_id: "owner",
    plan: "micro",
    starts_at: at,
    ends_at: "2026-12-05T00:00:00+05:30",
    status: "active",
    razorpay_sub_id: "pay",
  };
  const result = reconcileBilling(
    [
      order,
      { ...order, id: "credit", owner_id: "second", amount_paise: 0, razorpay_payment_id: null },
      { ...order, id: "problem", status: "created", razorpay_payment_id: "check", review: "true" },
      {
        ...order,
        id: "old",
        owner_id: "other",
        created_at: "2026-11-30T18:29:59Z",
        razorpay_payment_id: "prev",
      },
    ],
    [
      term,
      { ...term, id: "ct", owner_id: "second", razorpay_sub_id: null },
      { ...term, id: "past", owner_id: "other", razorpay_sub_id: "prev", status: "expired" },
    ],
    "2026-12-01",
    "2026-12-01",
    now,
  );
  assert.equal(result.receiptsPaise, 65000);
  assert.equal(result.reviewCount, 1);
  assert.equal(result.payingOwners, 1);
  assert.equal(result.creditOnlyOwners, 1);
  assert.equal(result.renewalsDue, 1);
  assert.equal(result.allReceiptsPaise, 130000);
  const duplicated = reconcileBilling(
    [order, { ...order, id: "dup" }],
    [term],
    "2026-12-01",
    "2026-12-31",
    now,
  );
  assert.equal(duplicated.receiptsPaise, 0);
  assert.equal(duplicated.unmatched.length, 2);
});

test("an auditor never requests customer or billing data; failed sources are not zero", async () => {
  const calls: string[] = [];
  const admin = createClient("https://test.invalid", "mock", {
    global: {
      fetch: async (input) => {
        calls.push(new URL(String(input)).pathname);
        return Response.json({ message: "unavailable" }, { status: 400 });
      },
    },
  });
  await loadOverview(admin, "auditor");
  assert.deepEqual(calls, []);
  const sales = await loadOverview(admin, "sales");
  assert.equal(sales.activation, null);
  assert.equal(sales.fresh, null);
  assert.ok(
    calls.length > 0 && calls.every((path) => ["/rest/v1/owners", "/rest/v1/sales_leads"].includes(path)),
  );
});
