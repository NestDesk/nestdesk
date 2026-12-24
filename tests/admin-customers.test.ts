import { strict as assert } from "node:assert";
import test from "node:test";
import {
  directoryInput,
  maskedContact,
  propertyCapacity,
  searchConditions,
} from "../src/lib/admin/customers";

test("directory search quotes PostgREST syntax, escapes LIKE wildcards and normalizes Indian phones", () => {
  assert.equal(searchConditions("+91 98765 43210", ["phone"]), 'phone.ilike."%9876543210%"');
  assert.equal(searchConditions('a,b("test")', ["full_name"]), 'full_name.ilike."%a,b(\\"test\\")%"');
  assert.equal(searchConditions("pay_100%", ["receipt"]), 'receipt.ilike."%pay\\\\_100\\\\%%"');
  const id = "e0f41540-fdb8-45c5-b8af-78def529be77";
  assert.equal(searchConditions(id, ["full_name", "phone"]), "id.eq." + id);
  for (const invalid of [{ search: "*" }, { limit: 0 }, { offset: -1 }, { search: "x".repeat(255) }]) {
    assert.equal(directoryInput.safeParse(invalid).success, false);
  }
});

test("contact projections do not reveal full email or phone", () => {
  assert.deepEqual(maskedContact({ email: "owner@example.invalid", phone: "+919876543210" }), {
    email: "o•••@example.invalid",
    phone: "•••••• 3210",
  });
  assert.deepEqual(maskedContact({ email: "unavailable", phone: "1234" }), { email: null, phone: null });
});

test("blocked, unassigned and excess stays are flagged instead of inflating capacity", () => {
  const property = { id: "P", owner_id: "O", is_active: true };
  const rooms = [
    { id: "A", hostel_id: "P", status: "vacant", capacity: 1 },
    { id: "B", hostel_id: "P", status: "maintenance", capacity: 2 },
    { id: "C", hostel_id: "P", status: "inactive", capacity: 1 },
  ];
  const stays = ["A", "A", "B", null].map((room_id) => ({ room_id, hostel_id: "P", status: "active" }));
  stays.push({ room_id: "A", hostel_id: "P", status: "moved_out" });
  assert.deepEqual(propertyCapacity(property, rooms, stays), {
    rooms: 3,
    beds: 1,
    occupied: 1,
    blocked: 3,
    activeStays: 4,
    conflicts: 3,
  });
  assert.deepEqual(propertyCapacity({ ...property, is_active: false }, rooms, stays), {
    rooms: 3,
    beds: 0,
    occupied: 0,
    blocked: 4,
    activeStays: 4,
    conflicts: 4,
  });
});
