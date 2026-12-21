import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadOwnerImpact } from "../src/lib/owner-impact";

const now = new Date("2027-01-17T18:35:00Z"); // 18 Jan in India
const scope = {
  ownerId: "owner-a", joinedAt: "2026-12-31T18:30:00Z", cycleStart: "2027-01-11T19:00:00Z",
};
const paid = {
  plan: "starter", status: "paid", amount_paise: 0, created_at: "2026-12-31T18:29:00Z",
  updated_at: "2026-12-31T18:30:00Z",
  notes: { total_credit_applied_paise: 29900, credit_used_paise: 29900, welcome_credit_paise: 29900 },
};
const portions = {
  Breakfast: { prepared: 10, served: 8 }, Lunch: { prepared: 6, served: 5 },
  Snacks: { prepared: 4, served: 3 }, Dinner: { prepared: 10, served: 7 },
};

function mockAdmin(respond: (url: URL) => Response) {
  return createClient("https://test.invalid", "mock", {
    global: { fetch: async input => respond(new URL(String(input))) },
  });
}

test("impact periods use Indian calendar days, owner-scoped totals and actual servings", async () => {
  const queries: URL[] = [];
  const admin = mockAdmin(url => {
    queries.push(url);
    switch (url.pathname) {
      case "/rest/v1/payments": return Response.json([
        { paid_on: "2026-12-31", amount: 50.01, receipt_number: "A" },
        { paid_on: "2027-01-01", amount: 120.55, receipt_number: null },
        { paid_on: "2027-01-12", amount: 30.09, receipt_number: "B" },
      ]);
      case "/rest/v1/expenses": return Response.json([
        { expense_date: "2027-01-11", amount: 60.99 }, { expense_date: "2027-01-18", amount: 4.99 },
      ]);
      case "/rest/v1/mess_service": return Response.json([{ service_date: "2027-01-02", portions }]);
      case "/rest/v1/owners": return Response.json([{
        tenants: [{ count: 9 }], notices: [{ count: 4 }],
        hostels: [
          { reminders: [{ count: 1 }], tickets: [{ count: 2 }] },
          { reminders: [{ count: 6 }], tickets: [{ count: 3 }] },
        ],
      }]);
      default: throw new Error("Unexpected request");
    }
  });
  const { periods, memberDays } = await loadOwnerImpact(admin, { ...scope, orders: [paid] }, now);
  assert.equal(memberDays, 18);
  assert.deepEqual(periods.map(p => [p.key, p.rentPaise, p.paymentCount, p.receiptCount, p.expensePaise,
    p.expenseCount, p.mealsServed, p.creditsUsedPaise]), [
    ["all", 20065, 3, 2, 6598, 2, 23, 29900],
    ["month", 15064, 2, 1, 6598, 2, 23, 29900],
    ["cycle", 3009, 1, 1, 499, 1, 0, 0],
  ]);
  assert.equal(periods[0].tenantCount, 9);
  assert.equal(periods[0].noticeCount, 4);
  assert.equal(periods[0].reminderCount, 7);
  assert.equal(periods[0].resolvedCount, 5);
  assert.equal(queries.length, 6);
  for (const { pathname, searchParams: params } of queries) {
    const key = pathname.endsWith("/owners") ? "id" : pathname.endsWith("/expenses") ? "owner_id" : "hostels.owner_id";
    assert.equal(params.get(key), "eq.owner-a");
    if (pathname.endsWith("/payments")) {
      assert.equal(params.get("status"), "eq.paid");
      assert.equal(params.get("paid_on"), "lte.2027-01-18");
    }
    if (pathname.endsWith("/expenses")) assert.equal(params.get("deleted_at"), "is.null");
    if (pathname.endsWith("/owners")) {
      assert.equal(params.get("hostels.reminders.status"), "eq.sent");
      assert.equal(params.get("notices.is_published"), "eq.true");
      assert.equal(params.get("tenants.deleted_at"), "is.null");
      assert.equal(params.get("hostels.tickets.deleted_at"), "is.null");
    }
  }
  const counts = queries.filter(q => q.pathname.endsWith("/owners"));
  for (const field of ["tenants.first_activated_at", "notices.published_at", "hostels.reminders.sent_at", "hostels.tickets.created_at"]) {
    assert.deepEqual(counts.flatMap(q => q.searchParams.getAll(field)).filter(v => v.startsWith("gte.")).sort(),
      ["gte.2027-01-01T00:00:00+05:30", "gte.2027-01-12T00:00:00+05:30"]);
  }
});

test("credits are not double counted as plan savings, and Free has no current cycle", async () => {
  const orders = [
    paid,
    { ...paid, status: "created" },
    { ...paid, amount_paise: 312920, notes: { billing_cycle: "yearly", credit_used_paise: 10000 } },
    { ...paid, plan: "institution", amount_paise: 322920, notes: { billing_cycle: "yearly" } },
    { ...paid, amount_paise: 12345, notes: { billing_cycle: "yearly" } },
    { ...paid, amount_paise: 538920, notes: { billing_cycle: "yearly" } },
  ];
  const admin = mockAdmin(() => Response.json([]));
  const { periods } = await loadOwnerImpact(admin, { ...scope, orders, cycleStart: null }, now);
  assert.deepEqual(periods.map(p => p.key), ["all", "month"]);
  assert.equal(periods[0].creditsUsedPaise, 39900);
  assert.equal(periods[0].welcomeSavingsPaise, 29900);
  assert.equal(periods[0].savingsPaise, 29900 + 35880 + 59880);
});

test("impact paginates, discards partial totals on failure and keeps other metrics available", async () => {
  const admin = mockAdmin(({ pathname, searchParams }) => {
    const first = searchParams.get("offset") === "0";
    if (pathname.endsWith("/payments")) {
      return Response.json(Array(first ? 500 : 2).fill({ paid_on: "2027-01-03", amount: 0.01 }));
    }
    if (pathname.endsWith("/expenses")) {
      if (first) return Response.json(Array(500).fill({ expense_date: "2027-01-03", amount: 20 }));
      return Response.json({ message: "Unavailable" }, { status: 400 });
    }
    return Response.json([]);
  });
  const { periods: [all] } = await loadOwnerImpact(admin, { ...scope, orders: null }, now);
  assert.equal(all.paymentCount, 502);
  assert.equal(all.rentPaise, 502);
  assert.equal(all.receiptCount, 0);
  assert.equal(all.expensePaise, null);
  assert.equal(all.expenseCount, null);
  assert.equal(all.creditsUsedPaise, null);
  assert.equal(all.mealsServed, 0);
});
