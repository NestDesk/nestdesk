import { Suspense } from "react";
import { createClient } from "../../../lib/supabase/server";
import { createAdminClient } from "../../../lib/supabase/admin";
import { readAllPages } from "../../../lib/supabase/read-all-pages";
import { formatDateInIndia } from "../../../lib/date";
import {
  formatPlanLabel, getEffectivePlan, isSubscriptionCurrent, normalizeOwnerPlan,
} from "../../../lib/subscriptions";
import { getActivePlanCatalog, getPlanLimitsForOwner } from "../../../lib/subscription-plans";
import { availableWelcomePaise, getWelcomeCredit } from "../../../lib/welcome-credit";
import { OwnerLoadError } from "../../../components/layout/DashboardShell";
import { AlertBanner } from "../../../components/ui/alert-banner";
import { loadOwnerImpact, type OwnerImpactData } from "../../../lib/owner-impact";
import { OwnerImpact } from "../../../components/subscriptions/OwnerImpact";
import { SubscriptionsUsageClient } from "../../../components/subscriptions/SubscriptionsUsageClient";
import { SubscriptionHistoryClient } from "../../../components/subscriptions/SubscriptionHistoryClient";
import { SubscriptionPlans } from "../../../components/subscriptions/SubscriptionPlans";
import "./subscriptions.css";

async function ImpactPanel({ data }: { data: Promise<OwnerImpactData | null> }) {
  const impact = await data;
  return impact ? <OwnerImpact impact={impact} /> : (
    <AlertBanner variant="warning">Activity totals are temporarily unavailable. Refresh to try again.</AlertBanner>
  );
}

export default async function SubscriptionsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = createAdminClient();
  const { data: owner, error: ownerError } = await admin
    .from("owners")
    .select("id, created_at, active_plan_name, unused_credit_paise")
    .eq("user_id", user.id)
    .maybeSingle();

  if (ownerError) return <OwnerLoadError message="Could not load your owner account." />;
  if (!owner) return null;

  const orders = admin.from("payment_orders")
    .select("id, plan, status, amount_paise, receipt, razorpay_order_id, razorpay_payment_id, notes, created_at, updated_at")
    .eq("owner_id", owner.id)
    .or("status.eq.paid,and(status.eq.created,notes->>payment_review.eq.true)")
    .order("created_at", { ascending: false }).order("id");
  const creditFields = "id, event_type, amount_paise, balance_before, balance_after, note, payment_order_id, created_at, welcome_credit_paise:metadata->welcome_credit_paise";
  const creditPage = async (from: number, to: number) => {
    const result = await admin.from("credit_transactions").select(`${creditFields}, reversal_of`)
      .eq("owner_id", owner.id)
      .order("created_at", { ascending: false }).order("id").range(from, to);
    // Older deployments have no reversal column or reversal events. Keep the
    // owner ledger visible during rollout, but never mask other query errors.
    if (result.error?.code !== "42703" || !result.error.message.includes("reversal_of")) return result;
    const legacy = await admin.from("credit_transactions").select(creditFields)
      .eq("owner_id", owner.id)
      .order("created_at", { ascending: false }).order("id").range(from, to);
    return { data: legacy.data?.map((row) => ({ ...row, reversal_of: null })) ?? null, error: legacy.error };
  };
  const [
    { data: subscriptionHistory },
    { count: propertyCount },
    { count: tenantCount },
    paymentHistory,
    creditHistory,
    welcomeCredit,
    plans,
  ] = await Promise.all([
    admin.from("subscriptions")
      .select("id, plan, custom_plan_id, status, starts_at, ends_at, razorpay_sub_id, created_at")
      .eq("owner_id", owner.id)
      .order("starts_at", { ascending: false }),
    admin.from("hostels").select("id", { count: "exact", head: true }).eq("owner_id", owner.id),
    admin.from("tenants").select("id", { count: "exact", head: true })
      .eq("owner_id", owner.id).eq("status", "active").is("deleted_at", null),
    readAllPages((from, to) => orders.range(from, to)).catch(() => null),
    readAllPages(creditPage).catch(() => null),
    getWelcomeCredit(admin, owner.id).catch(() => undefined),
    getActivePlanCatalog(admin, owner.id),
  ]);

  if (!subscriptionHistory) {
    return <OwnerLoadError message="Could not load your current subscription." />;
  }

  // A missing grant (null) is normal. A failed lookup (undefined) must not
  // hide the existing plan or let the owner check out without their discount.
  const checkoutUnavailable = welcomeCredit === undefined;
  const welcomeCreditPaise = availableWelcomePaise(welcomeCredit ?? null);
  const unusedCreditPaise = owner.unused_credit_paise ?? 0;
  const subscription = subscriptionHistory?.[0] ?? null;
  const effectivePlan = getEffectivePlan(subscription);
  // Stream the summary independently so larger portfolios never hold up checkout.
  const impact = loadOwnerImpact(admin, {
    ownerId: owner.id, joinedAt: owner.created_at, orders: paymentHistory,
    cycleStart: effectivePlan === "free" ? null : subscription?.starts_at ?? null,
  }).catch(() => null);
  const [limits, customPlan] = await Promise.all([
    getPlanLimitsForOwner(admin, effectivePlan, owner.id),
    subscription?.custom_plan_id
      ? admin.from("custom_institution_plans").select("name")
          .eq("id", subscription.custom_plan_id).maybeSingle()
      : null,
  ]);
  const customName = customPlan?.data?.name?.trim() || owner.active_plan_name?.trim();
  const previousPlan = normalizeOwnerPlan(subscription?.plan);
  const previousName = previousPlan === "institution" && customName ? customName : formatPlanLabel(previousPlan);
  const downgradeNote = subscription && previousPlan !== "free" && !isSubscriptionCurrent(subscription)
    ? `${previousName} ${subscription.status === "cancelled" ? "was cancelled" : "expired"}${subscription.ends_at ? ` on ${formatDateInIndia(subscription.ends_at)}` : ""}. You’re now on the Free plan.`
    : null;
  const expiresOn = effectivePlan === "free" ? null : subscription?.ends_at;
  const usage = { propertyCount: propertyCount ?? 0, tenantCount: tenantCount ?? 0, ...limits };

  return (
    <div className="subscription-hub">
      <SubscriptionsUsageClient
        {...usage}
        currentPlanDisplayName={effectivePlan === "institution" && customName ? customName : formatPlanLabel(effectivePlan)}
        gracePeriod={effectivePlan !== "free" && subscription?.status === "grace_period"}
        unusedCreditPaise={unusedCreditPaise}
        welcomeCredit={welcomeCredit}
        welcomeCreditPaise={welcomeCreditPaise}
        impact={
          <Suspense fallback={
            <div role="status" className="space-y-3">
              <h2>Your NestDesk Impact</h2>
              <div className="h-36 animate-pulse rounded-xl bg-muted" />
              <span className="sr-only">Loading activity totals…</span>
            </div>
          }>
            <ImpactPanel data={impact} />
          </Suspense>
        }
        displayStartsOn={subscription?.starts_at}
        displayExpiresOn={expiresOn}
        downgradeNote={downgradeNote}
      />
      <SubscriptionPlans
        plans={plans}
        checkoutUnavailable={checkoutUnavailable}
        welcomeCreditPaise={welcomeCreditPaise}
        unusedCreditPaise={unusedCreditPaise}
        currentPlan={effectivePlan}
        currentCustomPlanId={subscription?.custom_plan_id ?? null}
        usage={usage}
      />
      {(!paymentHistory || !creditHistory) && (
        <AlertBanner variant="warning">Some billing history couldn’t be loaded. Refresh to try again.</AlertBanner>
      )}
      <SubscriptionHistoryClient
        subscriptionHistory={subscriptionHistory}
        paymentHistory={paymentHistory ?? []}
        creditHistory={creditHistory ?? []}
        welcomeCredit={welcomeCredit ?? null}
        welcomeCreditPaise={welcomeCreditPaise}
      />
    </div>
  );
}
