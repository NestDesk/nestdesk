import assert from "node:assert/strict";
import test from "node:test";
import { createOwnerPreview } from "../src/lib/owner-preview";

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
