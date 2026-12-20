import assert from "node:assert/strict";
import test from "node:test";
import { createOwnerPreview } from "../src/lib/owner-preview";
import { expenseGroups } from "../src/lib/expenses";
import { meals } from "../src/lib/food-mess";

test("the public dashboard, directory and floor plans describe one fictional portfolio", async () => {
  const { dashboard, tenants, roomsByHostel } = await createOwnerPreview("2026-01-01");
  const { properties, summary, tenants: counts } = dashboard.overview;
  assert.equal(counts.active, tenants.length);
  assert.equal(summary.occupiedBeds, counts.active);
  assert.equal(summary.totalBeds, summary.occupiedBeds + summary.vacantBeds);
  for (const property of properties) {
    assert.match(property.name, /^Property [A-Z]$/);
    const rooms = roomsByHostel[property.id];
    assert.equal(property.totalRooms, rooms.length);
    for (const room of rooms) {
      const occupants = tenants.filter((t) => t.room_id === room.id && t.hostel_id === property.id);
      assert.equal(room.occupancy, occupants.length);
      assert.ok(room.occupancy <= room.capacity);
    }
  }
  for (const tenant of tenants) {
    assert.match(tenant.full_name, /^Tenant \d+$/);
    assert.equal(tenant.email, null);
    assert.equal(tenant.phone, null);
  }
});

test("demo rent and expenses reconcile across screens at month boundaries", async () => {
  for (const today of ["2026-01-01", "2028-02-29", "2026-12-31"]) {
    const { dashboard, ledger, payments, expenses, duesToday } = await createOwnerPreview(today);
    assert.ok(payments.every((p) => p.paid_on <= today && p.paid_on >= p.billing_start));
    assert.ok(expenses.every((e) => e.expense_date <= today));
    assert.equal(dashboard.received, payments.reduce((sum, p) => sum + p.amount, 0));
    assert.equal(dashboard.expected, ledger.reduce((sum, row) => sum + (row.rent ?? 0), 0));
    const outstanding = ledger.reduce((sum, row) => sum + (row.pending ?? 0), 0);
    assert.equal(dashboard.expected - dashboard.received, outstanding);
    assert.ok(duesToday > 0 && duesToday <= outstanding);
    assert.equal(dashboard.expenses, expenses.reduce((sum, row) => sum + row.amount, 0));
  }
});

test("demo meal responses and kitchen spending reconcile to each property's residents and bills", async () => {
  for (const date of ["2026-01-01", "2028-02-29", "2026-12-31"]) {
    const { mess, tenants, expenses, dashboard, propertyExpenseTotals } = await createOwnerPreview(date);
    assert.equal(mess.length, dashboard.overview.properties.length);
    for (const kitchen of mess) {
      assert.equal(kitchen.residents, tenants.filter((tenant) => tenant.hostel_id === kitchen.hostelId).length);
      for (const meal of meals) {
        const { attending, skipping, unanswered } = kitchen.responses[meal];
        assert.ok(Math.min(attending, skipping, unanswered) >= 0);
        assert.equal(attending + skipping + unanswered, kitchen.residents);
      }
      const bills = expenses.filter((row) => row.hostel_id === kitchen.hostelId && expenseGroups.mess.all.includes(row.category));
      assert.equal(kitchen.paid, bills.reduce((sum, bill) => sum + bill.amount, 0));
      assert.ok(kitchen.prepared >= kitchen.served && kitchen.served > 0);
      assert.equal(kitchen.cost, kitchen.paid / kitchen.served);
    }
    assert.equal(propertyExpenseTotals.paid.amount + mess.reduce((sum, item) => sum + item.paid, 0), dashboard.expenses);
  }
});
