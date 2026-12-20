import { getMonthRange, toIndianDateString } from "../date";
import { normalizeIndianPhone } from "../phone";
import type { createAdminClient } from "../supabase/admin";
import { readPages } from "../supabase/read-all-pages";
import {
  getReminderCycle, reminderBlock, reminderUsage, reminderValues, REMINDER_COOLDOWN_HOURS,
  type RentReminder,
} from "./rent-reminder-details";
import { sendWhatsAppViaMsg91 } from "./msg91";

type Admin = ReturnType<typeof createAdminClient>;
type Scope = { ownerId: string; tenantIds?: string[] } | { scheduled: true };
type Property = {
  name: string;
  owner_id: string;
  property_billing: { upi_id: string | null } | null;
};

async function getCoverage(admin: Admin, ids: string[], since: string) {
  const coverage = new Map<string, string>();
  const payments = admin.from("payments").select("tenant_id, billing_end, month")
    .in("tenant_id", ids).eq("status", "paid")
    .or(`billing_end.gte.${since},and(billing_end.is.null,month.gte.${since})`).order("id");
  for await (const page of readPages((from, to) => payments.range(from, to))) {
    for (const row of page) {
      // Older payments may only have a billing month.
      const end = row.billing_end ?? getMonthRange(0, row.month.slice(0, 7)).to;
      if (end > (coverage.get(row.tenant_id) ?? "")) coverage.set(row.tenant_id, end);
    }
  }
  return coverage;
}

async function getSentTimes(admin: Admin, ids: string[], today: string, now: Date) {
  const times = new Map<string, string[]>();
  const monthStart = Date.parse(today.slice(0, 7) + "-01T00:00:00+05:30");
  const cooldownStart = now.getTime() - REMINDER_COOLDOWN_HOURS * 3_600_000;
  const logs = admin.from("rent_reminder_logs").select("tenant_id, sent_at")
    .in("tenant_id", ids).eq("template_name", "rent_reminder").eq("status", "sent")
    .gte("sent_at", new Date(Math.min(monthStart, cooldownStart)).toISOString()).order("id");
  for await (const page of readPages((from, to) => logs.range(from, to))) {
    for (const log of page) {
      const sent = times.get(log.tenant_id) ?? [];
      sent.push(log.sent_at);
      times.set(log.tenant_id, sent);
    }
  }
  return times;
}

// Re-read the same owner-scoped data for review and send. Never trust client amounts or destinations.
export async function loadRentReminders(admin: Admin, scope: Scope, now = new Date()) {
  const today = toIndianDateString(now);
  const reminders: RentReminder[] = [];
  const tenants = admin.from("tenants")
    .select("id, full_name, phone, owner_id, hostel_id, agreed_rent_amount, rent_start_date, move_out_date, rooms(room_number, hostel_id, deleted_at), hostels!tenants_hostel_id_fkey!inner(name, owner_id, property_billing(upi_id))")
    .eq("status", "active").is("deleted_at", null)
    .not("rent_start_date", "is", null).gt("agreed_rent_amount", 0).order("id");
  if ("ownerId" in scope) {
    tenants.eq("owner_id", scope.ownerId);
    if (scope.tenantIds) tenants.in("id", scope.tenantIds);
  }

  // A current cycle can start in the preceding calendar month.
  const since = getMonthRange(-1, today.slice(0, 7)).from;
  for await (const page of readPages((from, to) => tenants.range(from, to))) {
    for (let offset = 0; offset < page.length; offset += 100) {
      const batch = page.slice(offset, offset + 100);
      const ids = batch.map((tenant) => tenant.id);
      const [coverage, sentTimes] = await Promise.all([
        getCoverage(admin, ids, since),
        getSentTimes(admin, ids, today, now),
      ]);
      for (const tenant of batch) {
        const property = tenant.hostels as unknown as Property;
        const room = tenant.rooms as unknown as { room_number: string; hostel_id: string; deleted_at: string | null } | null;
        if (property.owner_id !== tenant.owner_id) continue;
        const cycle = getReminderCycle({
          rentStart: tenant.rent_start_date,
          agreedRent: Number(tenant.agreed_rent_amount),
          coveredThrough: coverage.get(tenant.id) ?? null,
        }, today);
        if (tenant.move_out_date && cycle.end > tenant.move_out_date) continue;
        if ("scheduled" in scope && cycle.start !== today) continue;

        let phone = "";
        try {
          phone = normalizeIndianPhone(tenant.phone ?? "");
        } catch {
          // Show an actionable disabled row rather than silently dropping the tenant.
        }
        reminders.push({
          tenantId: tenant.id,
          name: tenant.full_name?.trim() || "Tenant",
          phone,
          hostelId: tenant.hostel_id,
          property: property.name,
          room: room && room.hostel_id === tenant.hostel_id && !room.deleted_at ? room.room_number : null,
          upi: property.property_billing?.upi_id?.trim() || null,
          ...cycle,
          ...reminderUsage(sentTimes.get(tenant.id) ?? [], today),
        });
      }
    }
  }
  return { today, reminders };
}

export async function sendRentReminderForTenant(
  admin: Admin,
  row: RentReminder,
): Promise<{ sent: boolean; reason?: string }> {
  if (process.env.MSG91_ENABLED !== "true") return { sent: false, reason: "WhatsApp is disabled." };
  const blocked = reminderBlock(row, Date.now());
  if (blocked) return { sent: false, reason: blocked };

  const components = Object.entries(reminderValues(row)).map(([parameter_name, value], i) => [
    `body_${i + 1}`, { parameter_name, type: "text", value },
  ]);
  let sent = false;
  try {
    await sendWhatsAppViaMsg91({
      phoneE164: row.phone,
      templateName: "rent_reminder",
      languageCode: "en",
      templateComponents: Object.fromEntries(components),
    });
    sent = true;
  } catch {
    // Keep provider details and credentials out of the owner response.
  }

  const { error } = await admin.from("rent_reminder_logs").insert({
    tenant_id: row.tenantId,
    hostel_id: row.hostelId,
    reminder_month: toIndianDateString().slice(0, 7),
    template_name: "rent_reminder",
    status: sent ? "sent" : "failed",
  });
  if (!sent) return { sent: false, reason: "WhatsApp request failed." };
  // A logging failure must not encourage a duplicate send.
  return error ? { sent: true, reason: "Submitted, but reminder history could not be updated." } : { sent: true };
}
