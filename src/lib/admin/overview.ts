import type { SupabaseClient } from "@supabase/supabase-js";
import { readAllPages } from "../supabase/read-all-pages";
import { loadAdminBilling, loadAdminRent } from "./billing";
import { activationRows, activityPeriod, cohortRange, portfolioTotals, summarizeActivation } from "./metrics";
import { caseTeams } from "./cases";
import { previousRange, shiftDate } from "../reports/period";
import { OWNER_PLANS } from "../subscriptions";
import { canAdmin, type AdminRole } from "./permissions";

export async function loadCohort(admin: SupabaseClient, range = cohortRange()) {
  const owners = await readAllPages((from, to) =>
    admin
      .from("owners")
      .select("id,full_name,created_at")
      .gte("created_at", range.from + "T00:00:00+05:30")
      .lt("created_at", range.before + "T00:00:00+05:30")
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  const rows: ReturnType<typeof activationRows> = [];
  for (let i = 0; i < owners.length; i += 80) {
    const batch = owners.slice(i, i + 80),
      ids = batch.map((o) => o.id);
    const [properties, rooms, stays] = await Promise.all([
      readAllPages((from, to) =>
        admin.from("hostels").select("id,owner_id,is_active").in("owner_id", ids).order("id").range(from, to),
      ),
      readAllPages((from, to) =>
        admin
          .from("rooms")
          .select("id,hostel_id,capacity,status,hostels!inner(owner_id)")
          .is("deleted_at", null)
          .in("hostels.owner_id", ids)
          .order("id")
          .range(from, to),
      ),
      readAllPages((from, to) =>
        admin
          .from("tenants")
          .select("owner_id,status,first_activated_at")
          .in("owner_id", ids)
          .is("deleted_at", null)
          .order("id")
          .range(from, to),
      ),
    ]);
    rows.push(...activationRows(batch, properties, rooms, stays));
  }
  return { rows, summary: summarizeActivation(rows), range };
}

async function portfolio(admin: SupabaseClient) {
  const [properties, rooms, tenants] = await Promise.all([
    readAllPages((from, to) =>
      admin.from("hostels").select("id,owner_id,is_active").order("id").range(from, to),
    ),
    readAllPages((from, to) =>
      admin
        .from("rooms")
        .select("id,hostel_id,capacity,status")
        .is("deleted_at", null)
        .order("id")
        .range(from, to),
    ),
    readAllPages((from, to) =>
      admin
        .from("tenants")
        .select("hostel_id,room_id,status")
        .in("status", ["active", "pending"])
        .is("deleted_at", null)
        .order("id")
        .range(from, to),
    ),
  ]);
  return portfolioTotals(properties, rooms, tenants);
}

async function optional<T>(enabled: boolean, read: () => Promise<T>) {
  if (!enabled) return null;
  try {
    return await read();
  } catch {
    return null;
  }
}

export async function loadOverview(admin: SupabaseClient, role: AdminRole, filter?: string) {
  const now = new Date();
  const period = activityPeriod(filter, now),
    range = cohortRange(now);
  const { start, end } = period;
  const [billing, rent, activation, inventory, inbox, fresh, failures] = await Promise.all([
    optional(canAdmin(role, "billing"), async () => {
      const {
        receiptsPaise,
        receiptCount,
        payingOwners,
        renewalsDue,
        reviewCount,
        creditOnlyOwners,
        paying,
        orderForTerm,
      } = await loadAdminBilling(admin, start, end);
      const prior = previousRange({ startDate: start, endDate: end });
      const priorStart = Date.parse(prior.startDate + "T00:00:00+05:30");
      const priorEnd = Date.parse(start + "T00:00:00+05:30");
      let previousPaise = 0;
      for (const order of orderForTerm.values()) {
        const created = Date.parse(order.created_at);
        if (created >= priorStart && created < priorEnd) previousPaise += order.amount_paise;
      }
      const mix = OWNER_PLANS.filter((p) => p !== "free").map((plan) => ({
        plan,
        count: paying.filter((term) => term.plan === plan).length,
      }));
      return {
        receiptsPaise,
        receiptCount,
        payingOwners,
        renewalsDue,
        reviewCount,
        creditOnlyOwners,
        prior,
        previousPaise,
        mix,
      };
    }),
    optional(canAdmin(role, "operations"), async () => {
      const { rentRupees, receiptCount, disputeCount } = await loadAdminRent(admin, start, end);
      return { rentRupees, receiptCount, disputeCount };
    }),
    optional(canAdmin(role, "leads"), async () => (await loadCohort(admin, range)).summary),
    optional(canAdmin(role, "customers"), () => portfolio(admin)),
    optional(canAdmin(role, "inbox"), async () => {
      const { count, error } = await admin
        .from("admin_cases")
        .select("id", { count: "exact", head: true })
        .in("team", caseTeams(role))
        .neq("status", "resolved");
      if (error) throw error;
      return count;
    }),
    optional(canAdmin(role, "leads"), async () => {
      const { count, error } = await admin
        .from("sales_leads")
        .select("status", { count: "exact", head: true })
        .eq("status", "fresh");
      if (error) throw error;
      return count;
    }),
    optional(canAdmin(role, "operations"), async () => {
      const { count, error } = await admin
        .from("rent_reminder_logs")
        .select("id", { count: "exact", head: true })
        .gte("sent_at", end + "T00:00:00+05:30")
        .lt("sent_at", shiftDate(end, 1) + "T00:00:00+05:30")
        .eq("status", "failed");
      if (error) throw error;
      return count;
    }),
  ]);
  return {
    asOf: now.toISOString(),
    period,
    range,
    billing,
    rent,
    activation,
    inventory,
    inbox,
    fresh,
    failures,
  };
}
