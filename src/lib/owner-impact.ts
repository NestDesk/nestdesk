import type { SupabaseClient } from "@supabase/supabase-js";
import { formatDateInIndia, toIndianDate, toIndianDateString } from "./date";
import { serviceTotals, type ServiceDay } from "./mess-service";
import { daysBetween, rangeLabel } from "./reports/period";
import { getPlanAmountPaiseForCycle, getStarterProrationBasis } from "./subscriptions";
import { readPages } from "./supabase/read-all-pages";

type ImpactOrder = {
  plan: string;
  status: string;
  amount_paise: number;
  created_at: string;
  updated_at: string;
  notes: {
    billing_cycle?: string;
    total_credit_applied_paise?: number;
    credit_used_paise?: number;
    welcome_credit_paise?: number;
  } | null;
};

type ImpactScope = {
  ownerId: string;
  joinedAt: string;
  cycleStart: string | null;
  orders: ImpactOrder[] | null;
};

type Period = { key: "all" | "month" | "cycle"; dateLabel: string; from: string | null };
type Count = { count: number }[];
type EventCounts = {
  tenants: Count;
  notices: Count;
  hostels: { reminders: Count; tickets: Count }[];
};

// Only count an annual saving when the original order matches a known standard
// rate. A custom quote, a balance transfer or unused paid time is not a saving.
function annualSavings(order: ImpactOrder, applied: number) {
  const { plan, notes } = order;
  if (notes?.billing_cycle !== "yearly" || (plan !== "starter" && plan !== "micro" && plan !== "pro")) return 0;
  const annual = plan === "starter" ? getStarterProrationBasis("yearly", order)
    : getPlanAmountPaiseForCycle(plan, "yearly");
  // At 10% off, the saving is 1/9 of the discounted price.
  return order.amount_paise + applied === annual ? Math.round(annual / 9) : 0;
}

function billingTotals(orders: ImpactOrder[] | null, period: Period, now: number) {
  if (!orders) return { creditsUsedPaise: null, savingsPaise: null, welcomeSavingsPaise: null };
  let creditsUsedPaise = 0, savingsPaise = 0, welcomeSavingsPaise = 0;
  for (const order of orders) {
    if (order.status !== "paid") continue;
    const settled = Date.parse(order.updated_at || order.created_at);
    if (settled > now || (period.from && settled < Date.parse(period.from))) continue;
    const applied = order.notes?.total_credit_applied_paise ?? order.notes?.credit_used_paise ?? 0;
    const welcome = order.notes?.welcome_credit_paise ?? 0;
    creditsUsedPaise += applied;
    welcomeSavingsPaise += welcome;
    savingsPaise += welcome + annualSavings(order, applied);
  }
  return { creditsUsedPaise, savingsPaise, welcomeSavingsPaise };
}

// Fold a page at a time into all three ranges; never send individual financial
// records to the browser or count a partially loaded source as a complete total.
async function summarize<Row, Totals>(
  periods: Period[], pages: AsyncIterable<Row[]>, date: (row: Row) => string,
  initial: () => Totals, add: (totals: Totals, row: Row) => void,
) {
  const totals = periods.map(initial);
  try {
    for await (const rows of pages) {
      for (const row of rows) {
        const day = date(row);
        periods.forEach(({ from }, index) => {
          if (!from || day >= from.slice(0, 10)) add(totals[index], row);
        });
      }
    }
    return totals;
  } catch {
    return null;
  }
}

export async function loadOwnerImpact(admin: SupabaseClient, scope: ImpactScope, now = new Date()) {
  const { ownerId, orders } = scope;
  const today = toIndianDateString(now);
  const joined = toIndianDate(scope.joinedAt);
  const cycle = toIndianDate(scope.cycleStart);
  const periods: Period[] = [{ key: "all", from: null, dateLabel: "Through " + formatDateInIndia(today) }];
  function addPeriod(key: Period["key"], startDate: string) {
    periods.push({ key, from: startDate + "T00:00:00+05:30", dateLabel: rangeLabel({ startDate, endDate: today }) });
  }
  addPeriod("month", today.slice(0, 7) + "-01");
  if (cycle && cycle <= today) addPeriod("cycle", cycle);

  const rent = admin.from("payments").select("paid_on, amount, receipt_number, hostels!inner()")
    .eq("hostels.owner_id", ownerId).eq("status", "paid").lte("paid_on", today).order("id");
  const bills = admin.from("expenses").select("expense_date, amount")
    .eq("owner_id", ownerId).is("deleted_at", null).lte("expense_date", today).order("id");
  const service = admin.from("mess_service").select("service_date, portions, hostels!inner()")
    .eq("hostels.owner_id", ownerId).lte("service_date", today).order("service_date").order("hostel_id");

  // One count-only query per period. Each embedded relation is independently
  // scoped to this owner, without fetching tenant or message details.
  async function counts({ from }: Period) {
    const through = now.toISOString();
    const query = admin.from("owners")
      .select("tenants(count), notices(count), hostels(reminders:rent_reminder_logs(count), tickets:maintenance_requests(count))")
      .eq("id", ownerId)
      .is("tenants.deleted_at", null).lte("tenants.first_activated_at", through)
      .is("notices.deleted_at", null).eq("notices.is_published", true).lte("notices.published_at", through)
      .eq("hostels.reminders.template_name", "rent_reminder").eq("hostels.reminders.status", "sent")
      .lte("hostels.reminders.sent_at", through)
      // Match Reports: requests raised during the range that are now resolved.
      // Comments also change updated_at, so it isn't a resolution timestamp.
      .is("hostels.tickets.deleted_at", null).in("hostels.tickets.status", ["completed", "resolved", "closed"])
      .lte("hostels.tickets.created_at", through);
    if (from) {
      query.gte("tenants.first_activated_at", from).gte("notices.published_at", from)
        .gte("hostels.reminders.sent_at", from).gte("hostels.tickets.created_at", from);
    }
    const { data } = await query.maybeSingle<EventCounts>();
    return {
      tenantCount: data?.tenants?.[0]?.count ?? null,
      noticeCount: data?.notices?.[0]?.count ?? null,
      reminderCount: data?.hostels?.reduce((n, h) => n + h.reminders[0].count, 0) ?? null,
      resolvedCount: data?.hostels?.reduce((n, h) => n + h.tickets[0].count, 0) ?? null,
    };
  }

  const [payments, expenses, meals, events] = await Promise.all([
    summarize(periods, readPages((from, to) => rent.range(from, to)), row => row.paid_on,
      () => ({ rentPaise: 0, paymentCount: 0, receiptCount: 0 }), (total, row) => {
        total.rentPaise += Math.round(Number(row.amount) * 100);
        total.paymentCount++;
        if (row.receipt_number) total.receiptCount++;
      }),
    summarize(periods, readPages((from, to) => bills.range(from, to)), row => row.expense_date,
      () => ({ expensePaise: 0, expenseCount: 0 }), (total, row) => {
        total.expensePaise += Math.round(Number(row.amount) * 100);
        total.expenseCount++;
      }),
    summarize(periods, readPages((from, to) => service.range(from, to)
      .overrideTypes<ServiceDay[], { merge: false }>()), row => row.service_date,
      () => ({ served: 0 }), (total, row) => { total.served += serviceTotals([row]).served; }),
    Promise.all(periods.map(counts)),
  ]);
  return {
    memberDays: joined ? Math.max(1, daysBetween(joined, today) + 1) : null,
    periods: periods.map((period, i) => ({
      key: period.key, dateLabel: period.dateLabel, ...events[i],
      ...billingTotals(orders, period, now.getTime()),
      rentPaise: payments?.[i].rentPaise ?? null,
      paymentCount: payments?.[i].paymentCount ?? null,
      receiptCount: payments?.[i].receiptCount ?? null,
      expensePaise: expenses?.[i].expensePaise ?? null,
      expenseCount: expenses?.[i].expenseCount ?? null,
      mealsServed: meals?.[i].served ?? null,
    })),
  };
}

export type OwnerImpactData = Awaited<ReturnType<typeof loadOwnerImpact>>;
