import { getActivePlanCatalog } from "../../lib/subscription-plans";
import { listPlanDisplayConfigs } from "../../lib/subscriptions";
import { createAdminClient } from "../../lib/supabase/admin";
import { isServiceRoleKeyConfigured } from "../../lib/supabase/env-check";
import { SubscriptionPlans } from "../subscriptions/SubscriptionPlans";

async function loadPlans(userId?: string) {
  if (!isServiceRoleKeyConfigured()) return listPlanDisplayConfigs();

  const admin = createAdminClient();
  const owner = userId
    ? await admin.from("owners").select("id").eq("user_id", userId).maybeSingle()
    : null;

  return getActivePlanCatalog(admin, owner?.data?.id);
}

export async function PricingPlans({ userId }: { userId?: string }) {
  const plans = await loadPlans(userId);
  return <SubscriptionPlans mode="landing" plans={plans} isLoggedIn={!!userId} />;
}
