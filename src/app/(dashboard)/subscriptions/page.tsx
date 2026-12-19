import { createClient } from "../../../lib/supabase/server";
import { createAdminClient } from "../../../lib/supabase/admin";
import { formatDateInIndia } from "../../../lib/date";
import {
  formatPlanLabel, getEffectivePlan, isSubscriptionCurrent, normalizeOwnerPlan,
} from "../../../lib/subscriptions";
import { getActivePlanCatalog, getPlanLimitsForOwner } from "../../../lib/subscription-plans";
import { SubscriptionsUsageClient } from "../../../components/subscriptions/SubscriptionsUsageClient";
import { SubscriptionHistoryClient } from "../../../components/subscriptions/SubscriptionHistoryClient";
import { SubscriptionPlans } from "../../../components/subscriptions/SubscriptionPlans";
import "./subscriptions.css";

export default async function SubscriptionsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = createAdminClient();
  const { data: owner } = await admin
    .from("owners")
    .select("id, active_plan_name, unused_credit_paise")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!owner) return null;

  const [
    { data: subscriptionHistory },
    { count: propertyCount },
    { count: tenantCount },
    { data: paymentHistory },
    { data: creditHistory },
    plans,
  ] = await Promise.all([
    admin.from("subscriptions")
      .select("id, plan, custom_plan_id, status, starts_at, ends_at, razorpay_sub_id, created_at")
      .eq("owner_id", owner.id)
      .order("starts_at", { ascending: false }),
    admin.from("hostels").select("id", { count: "exact", head: true }).eq("owner_id", owner.id),
    admin.from("tenants").select("id", { count: "exact", head: true })
      .eq("owner_id", owner.id).eq("status", "active"),
    admin.from("payment_orders")
      .select("id, plan, status, amount_paise, receipt, razorpay_order_id, razorpay_payment_id, notes, created_at, updated_at")
      .eq("owner_id", owner.id).eq("status", "paid")
      .order("created_at", { ascending: false }),
    admin.from("credit_transactions")
      .select("id, event_type, amount_paise, balance_before, balance_after, note, payment_order_id, created_at")
      .eq("owner_id", owner.id)
      .order("created_at", { ascending: false }),
    getActivePlanCatalog(admin, owner.id),
  ]);

  const subscription = subscriptionHistory?.[0] ?? null;
  const effectivePlan = getEffectivePlan(subscription);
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
        unusedCreditPaise={owner.unused_credit_paise ?? 0}
        displayExpiresOn={expiresOn}
        downgradeNote={downgradeNote}
      />
      <SubscriptionPlans
        plans={plans}
        currentPlan={effectivePlan}
        currentCustomPlanId={subscription?.custom_plan_id ?? null}
        usage={usage}
      />
      <SubscriptionHistoryClient
        subscriptionHistory={subscriptionHistory ?? []}
        paymentHistory={paymentHistory ?? []}
        creditHistory={creditHistory ?? []}
      />
    </div>
  );
}
