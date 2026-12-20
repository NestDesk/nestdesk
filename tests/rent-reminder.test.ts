import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { getReminderCycle, reminderBlock, reminderMessage, reminderUsage, reminderValues, type RentReminder } from "../src/lib/messaging/rent-reminder-details";
import { loadRentReminders, sendRentReminderForTenant } from "../src/lib/messaging/rent-reminder";

const terms = { rentStart: "2026-12-10", agreedRent: 5000, coveredThrough: null };
const example: RentReminder = {
  ...getReminderCycle(terms, "2026-12-19"),
  name: "Asha", tenantId: "tenant", hostelId: "hostel", property: "Sunrise PG", room: "101",
  upi: "sunrise@example", phone: "+919000000000", count: 0, lastSent: null,
};

test("preview matches the one-month, seven-day WhatsApp template across New Year", () => {
  assert.equal(reminderMessage(example), `Hi Asha

Your rent for the billing period 10 Dec 2026 - 9 Jan 2027 is due.
Please make the payment of Rs5000 by 17 Dec 2026 to avoid late payment charges.

sunrise@example
Sunrise PG

Thank you!`);
});

test("one agreed rent on any day of the cycle, never prorated or accumulated", () => {
  const expected = { start: "2026-12-10", end: "2027-01-09", due: "2026-12-17", amount: 5000 };
  for (const day of ["2026-12-01", "2026-12-10", "2026-12-31", "2027-01-09"]) {
    assert.deepEqual(getReminderCycle(terms, day), expected);
  }
  assert.deepEqual(getReminderCycle({ ...terms, rentStart: "2025-05-10" }, "2027-01-09"), expected);
  assert.equal(getReminderCycle(terms, "2027-01-10").start, "2027-01-10");
});

test("paid coverage advances to the next anchored start, even for calendar-month receipts", () => {
  for (const coveredThrough of ["2026-12-31", "2027-01-09"]) {
    assert.deepEqual(getReminderCycle({ ...terms, coveredThrough }, "2026-12-19"), {
      start: "2027-01-10", end: "2027-02-09", due: "2027-01-17", amount: 5000,
    });
  }
  assert.equal(getReminderCycle({ ...terms, coveredThrough: "2027-04-09" }, "2026-12-19").start, "2027-04-10");
});

test("short months clamp without drifting the anchor or losing leap days", () => {
  const jan = { ...terms, rentStart: "2027-01-31" };
  assert.deepEqual(getReminderCycle(jan, "2027-01-31"), {
    start: "2027-01-31", end: "2027-02-27", due: "2027-02-07", amount: 5000,
  });
  assert.equal(getReminderCycle(jan, "2027-02-28").end, "2027-03-30");
  assert.equal(getReminderCycle(jan, "2028-02-29").start, "2028-02-29");
  assert.equal(getReminderCycle(jan, "2028-03-31").start, "2028-03-31");
  assert.equal(getReminderCycle({ ...terms, rentStart: "2026-12-01" }, "2028-02-01").end, "2028-02-29");
});

test("three sends per IST month, with a separate 24-hour cooldown across month boundaries", () => {
  const stamps = ["2026-12-31T18:29:59Z", "2026-12-31T18:30:00Z", "2027-01-01T18:30:00Z"];
  const usage = reminderUsage(stamps, "2027-01-03");
  assert.equal(usage.count, 2);
  assert.equal(reminderBlock({ ...example, ...usage }, Date.parse("2027-01-02T18:30:00Z")), null);
  assert.equal(reminderBlock({ ...example, count: 3 }, Date.now()), "Monthly limit reached");
  const carry = reminderUsage(stamps.slice(0, 1), "2027-01-01");
  assert.equal(carry.count, 0);
  assert.match(reminderBlock({ ...example, ...carry }, Date.parse("2026-12-31T18:31:00Z"))!, /^Wait/);
});

test("scheduled and manual sends share the reviewed MSG91 fields; no network or real credentials", async (t) => {
  const tenant = {
    id: "tenant", full_name: "Asha", owner_id: "owner", hostel_id: "hostel", phone: "9000000000",
    agreed_rent_amount: "5000", rent_start_date: "2026-12-10", move_out_date: null,
    rooms: { room_number: "101", hostel_id: "hostel", deleted_at: null },
    hostels: { name: "Sunrise PG", owner_id: "owner", property_billing: { upi_id: "sunrise@example" } },
  };
  const logs: unknown[] = [];
  const admin = createClient("https://test.invalid", "fake", {
    global: { fetch: async (input, init) => {
      const url = new URL(String(input));
      if (init?.method === "POST") {
        assert.equal(url.pathname, "/rest/v1/rent_reminder_logs");
        logs.push(JSON.parse(String(init.body)));
        return new Response(null, { status: 201 });
      }
      if (url.pathname === "/rest/v1/tenants") {
        // mess_choices also links tenants to hostels, but isn't the tenant's stay.
        assert.match(url.searchParams.get("select") ?? "", /hostels!tenants_hostel_id_fkey!inner\(/);
        assert.equal(url.searchParams.get("status"), "eq.active");
        assert.equal(url.searchParams.get("deleted_at"), "is.null");
        return Response.json([tenant, { ...tenant, id: "paid" }]);
      }
      if (url.pathname === "/rest/v1/payments") {
        return Response.json([{ tenant_id: "paid", billing_end: "2027-01-09" }]);
      }
      return Response.json([]);
    } },
  });
  const now = new Date("2026-12-09T21:00:00Z"); // 10 Dec, 02:30 IST
  const auto = await loadRentReminders(admin, { scheduled: true }, now);
  const manual = await loadRentReminders(admin, { ownerId: "owner" }, now);
  assert.deepEqual(auto.reminders, [example]);
  assert.deepEqual(manual.reminders[0], example);
  assert.equal(manual.reminders[1].start, "2027-01-10");
  assert.equal((await loadRentReminders(admin, { scheduled: true }, new Date("2026-12-11"))).reminders.length, 0);

  const previous = process.env;
  process.env = { ...previous, MSG91_ENABLED: "true", MSG91_AUTH_KEY: "fake", MSG91_INTEGRATED_NUMBER: "fake", MSG91_BASE_URL: "https://test.invalid" };
  t.after(() => { process.env = previous; });
  const provider = t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const template = JSON.parse(String(init.body)).payload.template;
    assert.equal(template.name, "rent_reminder");
    const [recipient] = template.to_and_components;
    assert.deepEqual(recipient.to, ["919000000000"]);
    Object.entries(reminderValues(example)).forEach(([parameter_name, value], i) => {
      assert.deepEqual(recipient.components["body_" + (i + 1)], { parameter_name, type: "text", value });
    });
    return Response.json({ success: true });
  });
  for (const row of [auto.reminders[0], manual.reminders[0]]) {
    assert.deepEqual(await sendRentReminderForTenant(admin, row), { sent: true });
  }
  assert.equal(provider.mock.callCount(), 2);
  assert.equal(logs.length, 2);
});
