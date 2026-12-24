import type { SupabaseClient } from "@supabase/supabase-js";
import { shiftDate } from "../reports/period";
import { isPaidPlan, normalizeOwnerPlan } from "../subscriptions";
import { readAllPages, readPages } from "../supabase/read-all-pages";
import { calculateDirectoryCoverage } from "../tenant-directory";

type Term = {
  id: string;
  owner_id: string;
  plan: string;
  starts_at: string;
  ends_at: string | null;
  status: string;
  razorpay_sub_id: string | null;
};

type Order = {
  id: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
  amount_paise: number;
  status: string;
  plan: string;
  razorpay_payment_id: string | null;
  review: string | null;
  applied: string | null;
  previousCredit: string | null;
};

// Do not resolve historical purchases from the owner's current plan. The payment
// ID is the join for cash; for fully credited orders settlement writes the same
// instant to payment_orders.updated_at and subscriptions.starts_at atomically.
// Duplicate keys and old records without this evidence must remain unmatched.
function uniqueBy<T>(rows: T[], keyFor: (row: T) => string | null) {
  const index = new Map<string, T | null>();
  for (const row of rows) {
    const key = keyFor(row);
    if (key) index.set(key, index.has(key) ? null : row);
  }
  return index;
}

function orderKey(order: Order) {
  if (order.razorpay_payment_id) return "payment:" + order.razorpay_payment_id;
  if (order.amount_paise === 0 && Number(order.applied ?? order.previousCredit) > 0) {
    return `credit:${order.owner_id}:${order.plan}:${order.updated_at}`;
  }
  return null;
}

function termKey(term: Term) {
  return term.razorpay_sub_id
    ? "payment:" + term.razorpay_sub_id
    : `credit:${term.owner_id}:${term.plan}:${term.starts_at}`;
}

export function reconcileBilling(
  orders: Order[],
  terms: Term[],
  start: string,
  end: string,
  now = Date.now(),
) {
  const from = Date.parse(start + "T00:00:00+05:30");
  const before = Date.parse(shiftDate(end, 1) + "T00:00:00+05:30");
  const byOrder = uniqueBy(orders, orderKey);
  const byTerm = uniqueBy(terms, termKey);
  const orderForTerm = new Map<string, Order>();
  const termForOrder = new Map<string, Term>();
  const receipts: Order[] = [];
  const review: Order[] = [];
  const unmatched: Order[] = [];
  let allReceiptsPaise = 0;
  let receiptsPaise = 0;

  for (const order of orders) {
    if (order.status !== "paid") {
      if (order.razorpay_payment_id && order.review === "true") review.push(order);
      else if (order.razorpay_payment_id) unmatched.push(order);
      continue;
    }
    const key = orderKey(order);
    const term = key && byOrder.get(key) === order ? byTerm.get(key) : null;
    if (
      !term ||
      term.owner_id !== order.owner_id ||
      term.plan !== order.plan ||
      (order.razorpay_payment_id && order.amount_paise <= 0)
    ) {
      unmatched.push(order);
      continue;
    }
    orderForTerm.set(term.id, order);
    termForOrder.set(order.id, term);
    if (order.amount_paise <= 0) continue;
    allReceiptsPaise += order.amount_paise;
    const created = Date.parse(order.created_at);
    if (created >= from && created < before) {
      receipts.push(order);
      receiptsPaise += order.amount_paise;
    }
  }

  const latest = new Map<string, Term>();
  const scheduled = new Set<string>();
  for (const term of terms) {
    if (term.status !== "active" && term.status !== "grace_period") continue;
    const begins = Date.parse(term.starts_at);
    if (begins > now) {
      if (term.status === "active" && orderForTerm.has(term.id)) scheduled.add(term.owner_id);
      continue;
    }
    const prior = latest.get(term.owner_id);
    if (!prior || begins > Date.parse(prior.starts_at)) latest.set(term.owner_id, term);
  }
  const current = [...latest.values()].filter(
    (term) => isPaidPlan(normalizeOwnerPlan(term.plan)) && (!term.ends_at || Date.parse(term.ends_at) > now),
  );
  const paying = current.filter(
    (term) => term.status === "active" && (orderForTerm.get(term.id)?.amount_paise ?? 0) > 0,
  );
  const credits = current.filter(
    (term) => term.status === "active" && orderForTerm.get(term.id)?.amount_paise === 0,
  );
  const renewals = paying
    .filter(
      (term) =>
        term.ends_at && Date.parse(term.ends_at) <= now + 7 * 86_400_000 && !scheduled.has(term.owner_id),
    )
    .sort((a, b) => Date.parse(a.ends_at!) - Date.parse(b.ends_at!));

  return {
    receiptsPaise,
    allReceiptsPaise,
    receiptCount: receipts.length,
    payingOwners: paying.length,
    renewalsDue: renewals.length,
    reviewCount: review.length,
    creditOnlyOwners: credits.length,
    orders,
    terms,
    receipts,
    paying,
    renewals,
    review,
    unmatched,
    credits,
    current,
    orderForTerm,
    termForOrder,
  };
}

// Caller must authorize company billing before using this service-role loader.
// Read only the settlement evidence. Never load signatures or arbitrary notes.
export async function loadAdminBilling(admin: SupabaseClient, start: string, end: string) {
  const [orders, terms] = await Promise.all([
    readAllPages((from, to) =>
      admin
        .from("payment_orders")
        .select(
          "id, owner_id, plan, status, amount_paise, razorpay_payment_id, created_at, updated_at, review:notes->>payment_review, applied:notes->>total_credit_applied_paise, previousCredit:notes->>credit_used_paise",
        )
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to)
        .overrideTypes<Order[], { merge: false }>(),
    ),
    readAllPages((from, to) =>
      admin
        .from("subscriptions")
        .select("id, owner_id, plan, status, starts_at, ends_at, razorpay_sub_id")
        .order("starts_at", { ascending: false })
        .order("id")
        .range(from, to)
        .overrideTypes<Term[], { merge: false }>(),
    ),
  ]);
  return reconcileBilling(orders, terms, start, end);
}

export async function loadAdminRent(admin: SupabaseClient, start: string, end: string) {
  const disputes = admin
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("status", "disputed");
  const [totals, { count, error }] = await Promise.all([sumReceipts(), disputes]);
  if (error || count == null) throw new Error("Could not count disputes.");
  return { ...totals, disputeCount: count };

  async function sumReceipts() {
    let paise = 0;
    let receiptCount = 0;
    const methods = new Map<string, number>();
    for await (const batch of readPages((from, to) =>
      admin
        .from("payments")
        .select("amount, method")
        .eq("status", "paid")
        .gte("paid_on", start)
        .lte("paid_on", end)
        .order("id")
        .range(from, to),
    )) {
      for (const row of batch) {
        const method = row.method || "unknown";
        methods.set(method, (methods.get(method) ?? 0) + 1);
        paise += Math.round(Number(row.amount) * 100);
        receiptCount++;
      }
    }
    return { rentRupees: paise / 100, receiptCount, methods };
  }
}

// A resident who has never paid has no payment row. Start from active stays,
// then use the same paid-through cutoff as the owner's tenant directory.
export async function loadActiveDues(admin: SupabaseClient, today: string) {
  const dues: { id: string; hostel_id: string; from: string; amount: number }[] = [];
  let paise = 0;
  let incomplete = 0;
  for await (const residents of readPages((from, to) =>
    admin
      .from("tenants")
      .select("id, hostel_id, status, join_date, rent_start_date, agreed_rent_amount, move_out_date")
      .eq("status", "active")
      .is("deleted_at", null)
      .order("id")
      .range(from, to),
  )) {
    const { data, error } = await admin.rpc("get_latest_paid_billing_end", {
      p_tenant_ids: residents.map((r) => r.id),
    });
    if (error || !data) throw new Error("Paid-through coverage unavailable.");
    const covered = new Map<string, string>(
      data.map((row: { tenant_id: string; billing_end: string }) => [row.tenant_id, row.billing_end]),
    );
    const balances = calculateDirectoryCoverage(
      residents.map((r) => ({
        ...r,
        rent_start_date: r.rent_start_date ?? r.join_date,
        covered_till: covered.get(r.id) ?? null,
      })),
      today,
    );
    for (const resident of residents) {
      const balance = balances[resident.id];
      if (!balance) {
        incomplete++;
      } else if (balance.pendingFrom && balance.pendingAmount > 0) {
        paise += Math.round(balance.pendingAmount * 100);
        dues.push({
          id: resident.id,
          hostel_id: resident.hostel_id,
          from: balance.pendingFrom,
          amount: balance.pendingAmount,
        });
      }
    }
  }
  dues.sort((a, b) => a.from.localeCompare(b.from));
  return { dues, incomplete, total: paise / 100 };
}
