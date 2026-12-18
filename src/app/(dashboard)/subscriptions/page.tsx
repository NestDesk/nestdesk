import { createClient } from "../../../lib/supabase/server";
import { createAdminClient } from "../../../lib/supabase/admin";
import { formatDateInIndia } from "../../../lib/date";
import {
  formatPlanLabel,
  getEffectivePlan,
  isSubscriptionCurrent,
  normalizeOwnerPlan,
  type SubscriptionStatus,
} from "../../../lib/subscriptions";
import { getActivePlanCatalog, getPlanLimitsForOwner } from "../../../lib/subscription-plans";
import { SubscriptionsUsageClient } from "../../../components/subscriptions/SubscriptionsUsageClient";
import { SubscriptionHistoryClient } from "../../../components/subscriptions/SubscriptionHistoryClient";
import { PricingPlans } from "../../../components/layout/PricingPlans";

type SubscriptionRow = {
  id: string;
  plan: string;
  custom_plan_id: string | null;
  status: SubscriptionStatus;
  starts_at: string;
  ends_at: string | null;
  razorpay_sub_id: string | null;
};

export default async function SubscriptionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const admin = createAdminClient();

  const { data: owner } = await admin
    .from("owners")
    .select(
      "id, plan, active_plan_name, unused_credit_paise, full_name, address_line1, address_line2, city, state, pincode",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (!owner) return null;

  const { data: subscription } = await admin
    .from("subscriptions")
    .select("id, plan, custom_plan_id, status, starts_at, ends_at, razorpay_sub_id")
    .eq("owner_id", owner.id)
    .order("starts_at", { ascending: false })
    .limit(1)
    .maybeSingle<SubscriptionRow>();

  const { data: subscriptionCustomPlan } = subscription?.custom_plan_id
    ? await admin
        .from("custom_institution_plans")
        .select("name")
        .eq("id", subscription.custom_plan_id)
        .maybeSingle<{ name: string | null }>()
    : { data: null };

  const customPlanDisplayName =
    subscriptionCustomPlan?.name?.trim() || owner.active_plan_name?.trim() || null;

  const effectivePlan = getEffectivePlan(subscription ?? null);
  const planLimits = await getPlanLimitsForOwner(admin, effectivePlan, owner.id);
  const planCatalog = await getActivePlanCatalog(admin, owner.id);
  const currentSubscriptionPlan = subscription ? normalizeOwnerPlan(subscription.plan) : null;

  const isDowngradedToFreeAfterExpiry =
    effectivePlan === "free" &&
    subscription !== null &&
    !isSubscriptionCurrent(subscription) &&
    currentSubscriptionPlan !== "free";

  const displayExpiresOn = effectivePlan === "free" ? null : (subscription?.ends_at ?? null);

  const downgradeNote = isDowngradedToFreeAfterExpiry
    ? `${currentSubscriptionPlan === "institution" && customPlanDisplayName ? customPlanDisplayName : formatPlanLabel(currentSubscriptionPlan ?? "free")} expired on ${formatDateInIndia(
        subscription?.ends_at ?? new Date().toISOString(),
        {
          day: "2-digit",
          month: "short",
          year: "numeric",
        },
      )}. Your account has been downgraded to Free Plan.`
    : null;

  const currentPlanLabel =
    effectivePlan === "institution" && customPlanDisplayName
      ? customPlanDisplayName
      : formatPlanLabel(effectivePlan);
  const currentPlanDisplayLabel = downgradeNote ? `${currentPlanLabel} (downgraded)` : currentPlanLabel;

  const { count: propertyCount } = await admin
    .from("hostels")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", owner.id);

  const { count: tenantCount } = await admin
    .from("tenants")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", owner.id)
    .eq("status", "active");

  const { data: subscriptionHistory } = await admin
    .from("subscriptions")
    .select("id, plan, status, starts_at, ends_at, razorpay_sub_id, created_at")
    .eq("owner_id", owner.id)
    .order("starts_at", { ascending: false });

  const { data: paymentHistory } = await admin
    .from("payment_orders")
    .select(
      "id, plan, status, amount_paise, currency, receipt, razorpay_order_id, razorpay_payment_id, notes, created_at, updated_at",
    )
    .eq("owner_id", owner.id)
    .eq("status", "paid")
    .order("created_at", { ascending: false });

  const { data: creditHistory } = await admin
    .from("credit_transactions")
    .select(
      "id, event_type, amount_paise, balance_before, balance_after, note, payment_order_id, created_by, created_at",
    )
    .eq("owner_id", owner.id)
    .order("created_at", { ascending: false });

  const unusedCreditPaise = owner.unused_credit_paise ?? 0;

  return (
    <div className="plan-workspace mx-auto space-y-6">
      <SubscriptionsUsageClient
        currentPlanDisplayName={currentPlanDisplayLabel}
        propertyCount={propertyCount ?? 0}
        tenantCount={tenantCount ?? 0}
        maxProperties={planLimits.maxProperties}
        maxTenants={planLimits.maxTenants}
        unusedCreditPaise={unusedCreditPaise}
        displayExpiresOn={displayExpiresOn}
        downgradeNote={downgradeNote}
      />
      <PricingPlans
        isLoggedIn
        currentPlan={effectivePlan}
        currentCustomPlanId={subscription?.custom_plan_id ?? null}
        initialPlans={planCatalog}
        ctaText="Buy"
        title=""
        description=""
      />
      <SubscriptionHistoryClient
        currentPlan={effectivePlan}
        subscriptionHistory={subscriptionHistory ?? []}
        paymentHistory={paymentHistory ?? []}
        creditHistory={creditHistory ?? []}
        ownerProfile={owner ?? null}
      />
    </div>
  );
}
