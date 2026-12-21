import { getActivePlanCatalog } from "../../lib/subscription-plans";
import { listPlanDisplayConfigs } from "../../lib/subscriptions";
import { availableWelcomePaise, getWelcomeCredit, WELCOME_CREDIT_PAISE } from "../../lib/welcome-credit";
import { createAdminClient } from "../../lib/supabase/admin";
import { isServiceRoleKeyConfigured } from "../../lib/supabase/env-check";
import { SubscriptionPlans } from "../subscriptions/SubscriptionPlans";

export async function PricingPlans({ userId }: { userId?: string }) {
  // Show new-owner pricing publicly, but never assume a signed-in visitor qualifies.
  const publicOffer = userId ? 0 : WELCOME_CREDIT_PAISE;
  if (!isServiceRoleKeyConfigured()) {
    return <SubscriptionPlans mode="landing" plans={listPlanDisplayConfigs()} isLoggedIn={!!userId} welcomeCreditPaise={publicOffer} />;
  }

  const admin = createAdminClient();
  const owner = userId
    ? await admin.from("owners").select("id, unused_credit_paise").eq("user_id", userId).maybeSingle()
    : null;

  const ownerId = owner?.data?.id;
  const [plans, credit] = await Promise.all([
    getActivePlanCatalog(admin, ownerId),
    ownerId ? getWelcomeCredit(admin, ownerId).catch(() => undefined) : null,
  ]);
  return (
    <SubscriptionPlans
      mode="landing"
      plans={plans}
      isLoggedIn={!!userId}
      checkoutUnavailable={credit === undefined}
      welcomeCreditPaise={ownerId ? availableWelcomePaise(credit ?? null) : publicOffer}
      unusedCreditPaise={owner?.data?.unused_credit_paise ?? 0}
    />
  );
}
