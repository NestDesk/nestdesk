import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../../../../lib/supabase/server";
import { createAdminClient } from "../../../../../lib/supabase/admin";
import {
  getEffectivePlan,
  isSubscriptionCurrent,
  normalizeOwnerPlan,
  type SubscriptionStatus,
} from "../../../../../lib/subscriptions";

type CurrentSubscription = {
  id?: string;
  plan: string;
  status: SubscriptionStatus;
  razorpay_sub_id?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
};

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createAdminClient();

  const { data: owner, error: ownerError } = await admin
    .from("owners")
    .select("id, plan")
    .eq("user_id", user.id)
    .maybeSingle();

  if (ownerError) {
    return NextResponse.json({ error: "Could not load owner account." }, { status: 500 });
  }
  if (!owner) {
    return NextResponse.json({ error: "Owner account not found." }, { status: 403 });
  }

  const includePropertyState = request.nextUrl.searchParams.get("view") === "portal";
  const [subscriptionResult, propertyResult] = await Promise.all([
    admin.from("subscriptions")
      .select("id, status, starts_at, ends_at, razorpay_sub_id, plan")
      .eq("owner_id", owner.id)
      .in("status", ["active", "grace_period"])
      .order("starts_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    includePropertyState
      ? admin.from("hostels").select("is_active").eq("owner_id", owner.id)
          .order("is_active", { ascending: false, nullsFirst: false }).limit(1).maybeSingle()
      : null,
  ]);
  if (subscriptionResult.error) {
    return NextResponse.json({ error: "Could not load subscription." }, { status: 500 });
  }

  const subscription = subscriptionResult.data as CurrentSubscription | null;
  const ownerPlan = normalizeOwnerPlan(owner.plan);
  const effectivePlan = getEffectivePlan(subscription ?? null);
  const subscriptionStatus = subscription
    ? isSubscriptionCurrent(subscription)
      ? subscription.status
      : "expired"
    : null;

  return NextResponse.json({
    ownerPlan,
    plan: effectivePlan,
    ...(propertyResult ? {
      propertyState: propertyResult.error ? null
        : !propertyResult.data ? "none" : propertyResult.data.is_active === false ? "inactive" : "active",
    } : {}),
    subscription: subscription
      ? {
          id: subscription.id,
          plan: normalizeOwnerPlan(subscription.plan),
          status: subscriptionStatus,
          starts_at: subscription.starts_at,
          ends_at: subscription.ends_at,
          razorpay_payment_id: subscription.razorpay_sub_id,
        }
      : null,
  });
}
