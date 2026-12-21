import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "../../../lib/supabase/server";
import { createAdminClient } from "../../../lib/supabase/admin";
import {
  BILLING_CYCLES,
  buildOrderReceipt,
  getPlanConfig,
  getPlanAmountPaiseForCycle,
  getPlanRank,
  getStarterProrationBasis,
  inferBillingCycleFromSubscription,
  normalizeOwnerPlan,
  OWNER_PLANS,
  type BillingCycle,
  type OwnerPlan,
} from "../../../lib/subscriptions";
import { getWelcomeCredit, quoteSubscriptionCredits, welcomeAppliedToTerm } from "../../../lib/welcome-credit";
import { settleSubscriptionOrder } from "../../../lib/subscription-settlement";

const MINIMUM_AMOUNT_PAISE = 100;
const RAZORPAY_CURRENCY = "INR" as const;

const createOrderSchema = z.object({
  receipt: z.string().max(80).optional(),
  plan: z.enum(OWNER_PLANS).optional(),
  customPlanId: z.string().uuid().optional(),
  billingCycle: z.enum(BILLING_CYCLES).optional(),
  preview: z.boolean().optional(),
  confirm: z.boolean().optional(),
  expectedWelcomePaise: z.number().int().nonnegative().optional(),
});

type PlanSnapshot = {
  activePlanId: string | null;
  activePlanName: string;
};

type CustomPlanPricing = {
  id: string;
  name: string;
  monthly_price_paise: number;
  yearly_price_paise: number;
};

async function getAssignedCustomPlanForOwner(
  admin: ReturnType<typeof createAdminClient>,
  ownerId: string,
  customPlanId: string,
): Promise<CustomPlanPricing | null> {
  const { data } = await admin
    .from("owner_custom_institution_plans")
    .select(
      "custom_institution_plans!inner(id, name, monthly_price_paise, yearly_price_paise)",
    )
    .eq("owner_id", ownerId)
    .eq("custom_plan_id", customPlanId)
    .eq("is_active", true)
    .eq("custom_institution_plans.is_active", true)
    .maybeSingle();

  const nestedPlan = (data as { custom_institution_plans?: unknown } | null)
    ?.custom_institution_plans;

  if (Array.isArray(nestedPlan)) {
    return (nestedPlan[0] as CustomPlanPricing | null) ?? null;
  }

  return (nestedPlan as CustomPlanPricing | null) ?? null;
}

async function getActiveAssignedCustomPlanForOwner(
  admin: ReturnType<typeof createAdminClient>,
  ownerId: string,
): Promise<CustomPlanPricing | null> {
  const { data } = await admin
    .from("owner_custom_institution_plans")
    .select(
      "custom_institution_plans!inner(id, name, monthly_price_paise, yearly_price_paise)",
    )
    .eq("owner_id", ownerId)
    .eq("is_active", true)
    .eq("custom_institution_plans.is_active", true)
    .limit(1)
    .maybeSingle();

  const nestedPlan = (data as { custom_institution_plans?: unknown } | null)
    ?.custom_institution_plans;

  if (Array.isArray(nestedPlan)) {
    return (nestedPlan[0] as CustomPlanPricing | null) ?? null;
  }

  return (nestedPlan as CustomPlanPricing | null) ?? null;
}

async function getCustomPlanPricingById(
  admin: ReturnType<typeof createAdminClient>,
  customPlanId: string,
): Promise<CustomPlanPricing | null> {
  const { data } = await admin
    .from("custom_institution_plans")
    .select("id, name, monthly_price_paise, yearly_price_paise")
    .eq("id", customPlanId)
    .eq("is_active", true)
    .maybeSingle<CustomPlanPricing>();

  return data ?? null;
}

async function resolvePlanSnapshot(
  requestedPlan: OwnerPlan,
  customPlan: { id: string; name: string } | null,
): Promise<PlanSnapshot> {
  if (requestedPlan === "institution" && customPlan) {
    return {
      activePlanId: customPlan.id,
      activePlanName: customPlan.name,
    };
  }

  const { data: globalPlan } = await createAdminClient()
    .from("subscription_plans")
    .select("id, name")
    .eq("code", requestedPlan)
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; name: string | null }>();

  return {
    activePlanId: globalPlan?.id ?? null,
    activePlanName: globalPlan?.name?.trim() || getPlanConfig(requestedPlan).name,
  };
}

async function getOwnerContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: NextResponse.json({ error: "Unauthorized." }, { status: 401 }) };
  }

  const admin = createAdminClient();
  const { data: owner } = await admin
    .from("owners")
    .select("id, plan, unused_credit_paise")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!owner) {
    return {
      error: NextResponse.json(
        { error: "Owner account not found." },
        { status: 403 },
      ),
    };
  }

  return {
    owner,
    user,
  };
}

export async function POST(request: NextRequest) {
  const ownerCtx = await getOwnerContext();
  if ("error" in ownerCtx) {
    return ownerCtx.error;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error." },
      { status: 400 },
    );
  }

  const requestedPlan: OwnerPlan = normalizeOwnerPlan(
    parsed.data.plan ?? ownerCtx.owner.plan,
  );
  if (requestedPlan === "free") {
    return NextResponse.json({ error: "Choose a paid plan to upgrade." }, { status: 400 });
  }
  const billingCycle = parsed.data.billingCycle === "yearly" ? "yearly" : "monthly";
  const preview = parsed.data.preview === true;
  const confirm = parsed.data.confirm === true;
  const admin = createAdminClient();

  let customPlan: CustomPlanPricing | null = null;
  if (requestedPlan === "institution") {
    if (parsed.data.customPlanId) {
      customPlan = await getAssignedCustomPlanForOwner(
        admin,
        ownerCtx.owner.id,
        parsed.data.customPlanId,
      );
      if (!customPlan) {
        return NextResponse.json(
          {
            error:
              "The selected custom institution plan is not assigned to your account.",
          },
          { status: 400 },
        );
      }
    } else {
      customPlan = await getActiveAssignedCustomPlanForOwner(
        admin,
        ownerCtx.owner.id,
      );
      if (!customPlan) {
        return NextResponse.json(
          { error: "Assigned custom institution plan is not available." },
          { status: 400 },
        );
      }
    }
  }

  const currentOwnerCreditPaise = ownerCtx.owner.unused_credit_paise ?? 0;

  const [{ data: activeSubscription, error: subscriptionError }, welcome] = await Promise.all([
    admin.from("subscriptions")
      .select("id, plan, status, starts_at, ends_at, custom_plan_id, razorpay_sub_id, created_at")
      .eq("owner_id", ownerCtx.owner.id)
      .in("status", ["active", "grace_period"])
      .order("starts_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    getWelcomeCredit(admin, ownerCtx.owner.id).catch(() => undefined),
  ]);

  if (subscriptionError) {
    return NextResponse.json({ error: "Could not verify subscription." }, { status: 500 });
  }

  if (welcome === undefined) {
    return NextResponse.json({ error: "Could not check welcome credit. Please try again." }, { status: 503 });
  }
  const previousWelcomePaise = welcomeAppliedToTerm(welcome, activeSubscription?.id);

  const now = new Date();
  let activeSubscriptionPlan: OwnerPlan = "free";
  let activeBillingCycle: BillingCycle = "monthly";
  let activeEndsAt: Date | null = null;
  let activeStartsAt: Date | null = null;
  let hasActiveSubscription = false;

  if (activeSubscription?.ends_at) {
    const endsAt = new Date(activeSubscription.ends_at);
    if (endsAt > now) {
      hasActiveSubscription = true;
      activeSubscriptionPlan = normalizeOwnerPlan(activeSubscription.plan);
      activeEndsAt = endsAt;
      activeStartsAt = activeSubscription.starts_at
        ? new Date(activeSubscription.starts_at)
        : null;
      if (activeStartsAt && activeEndsAt) {
        activeBillingCycle = inferBillingCycleFromSubscription(
          activeStartsAt,
          activeEndsAt,
        );
      }
    }
  }

  const isDowngrade =
    hasActiveSubscription &&
    getPlanRank(requestedPlan) < getPlanRank(activeSubscriptionPlan);

  if (isDowngrade) {
    return NextResponse.json(
      {
        error:
          "Downgrades are blocked during an active subscription period. Please wait until the current billing period ends.",
      },
      { status: 400 },
    );
  }

  const activeCustomPlanId = activeSubscription?.custom_plan_id ?? null;
  const requestedCustomPlanId = parsed.data.customPlanId ?? null;
  const samePlan =
    requestedPlan === activeSubscriptionPlan &&
    billingCycle === activeBillingCycle &&
    (requestedPlan !== "institution"
      ? true
      : requestedCustomPlanId
        ? requestedCustomPlanId === activeCustomPlanId
        : customPlan?.id === activeCustomPlanId);

  if (samePlan) {
    return NextResponse.json(
      { error: "You are already on this plan." },
      { status: 400 },
    );
  }

  let currentAmountPaise = 0;
  if (hasActiveSubscription) {
    if (
      activeSubscriptionPlan === "institution" &&
      activeSubscription?.custom_plan_id
    ) {
      const activeCustomPricing = await getCustomPlanPricingById(
        admin,
        activeSubscription.custom_plan_id,
      );
      currentAmountPaise = activeCustomPricing
        ? activeBillingCycle === "yearly"
          ? activeCustomPricing.yearly_price_paise
          : activeCustomPricing.monthly_price_paise
        : getPlanAmountPaiseForCycle(activeSubscriptionPlan, activeBillingCycle);
    } else if (activeSubscriptionPlan === "starter" && activeSubscription && !previousWelcomePaise) {
      const paidOrders = admin
        .from("payment_orders")
        .select("amount_paise, notes")
        .eq("owner_id", ownerCtx.owner.id)
        .eq("plan", "starter")
        .eq("status", "paid");

      // Legacy credit-only orders have only this timestamp range to join on.
      const { data: order, error } = await (activeSubscription.razorpay_sub_id
        ? paidOrders.eq("razorpay_payment_id", activeSubscription.razorpay_sub_id)
        : paidOrders
            .is("razorpay_payment_id", null)
            .eq("amount_paise", 0)
            .gte("created_at", activeSubscription.starts_at)
            .lte("created_at", activeSubscription.created_at)
      ).maybeSingle();

      if (error) {
        return NextResponse.json({ error: "Could not verify Starter credit." }, { status: 500 });
      }
      currentAmountPaise = getStarterProrationBasis(activeBillingCycle, order);
    } else {
      currentAmountPaise = getPlanAmountPaiseForCycle(
        activeSubscriptionPlan,
        activeBillingCycle,
      );
    }
  }
  // A free Starter month has no paid time to refund on an upgrade. Micro
  // and Pro retain the value paid with cash and ordinary account credit.
  currentAmountPaise = Math.max(0, currentAmountPaise - previousWelcomePaise);
  const newAmountPaise =
    requestedPlan === "institution" && customPlan
      ? billingCycle === "yearly"
        ? customPlan.yearly_price_paise
        : customPlan.monthly_price_paise
      : getPlanAmountPaiseForCycle(requestedPlan, billingCycle);

  let prorationCreditPaise = 0;
  const currentPlanEndsAt = activeEndsAt?.toISOString() ?? null;

  if (hasActiveSubscription && activeEndsAt) {
    const millisRemaining = activeEndsAt.getTime() - now.getTime();
    const fallbackCycleMillis =
      (activeBillingCycle === "yearly" ? 365 : 30) *
      24 *
      60 *
      60 *
      1000;
    const cycleMillis =
      activeStartsAt && activeEndsAt.getTime() > activeStartsAt.getTime()
        ? activeEndsAt.getTime() - activeStartsAt.getTime()
        : fallbackCycleMillis;
    prorationCreditPaise = Math.round(
      (currentAmountPaise * Math.max(0, millisRemaining)) / cycleMillis,
    );
  }

  const {
    welcomeCreditPaise, availableCreditPaise, creditUsedPaise, leftoverCreditPaise, amountDuePaise,
  } = quoteSubscriptionCredits({
    plan: requestedPlan, cycle: billingCycle, pricePaise: newAmountPaise, welcome,
    ownerCreditPaise: currentOwnerCreditPaise, prorationPaise: prorationCreditPaise, now: now.getTime(),
  });

  if (!preview && parsed.data.expectedWelcomePaise !== undefined &&
      parsed.data.expectedWelcomePaise !== welcomeCreditPaise) {
    return NextResponse.json(
      { error: "Your welcome credit changed. Please review the updated price." },
      { status: 409 },
    );
  }

  if (preview) {
    return NextResponse.json({
      success: true,
      preview: true,
      requestedPlan,
      billingCycle,
      customPlanId: customPlan?.id ?? null,
      currentPlan: activeSubscriptionPlan,
      currentPlanBillingCycle: activeBillingCycle,
      currentPlanAmountPaise: currentAmountPaise,
      newPlanAmountPaise: newAmountPaise,
      currentOwnerCreditPaise,
      prorationCreditPaise,
      availableCreditPaise,
      welcomeCreditPaise,
      creditUsedPaise,
      leftoverCreditPaise,
      amountDuePaise,
      currentPlanEndsAt,
      requiresCheckout: amountDuePaise > 0,
    });
  }

  if (amountDuePaise === 0 && !confirm) {
    return NextResponse.json(
      {
        error:
          "No payment is required. Confirm the upgrade to apply it immediately.",
        amountDuePaise: 0,
        requiresCheckout: false,
      },
      { status: 400 },
    );
  }

  const receipt =
    parsed.data.receipt?.trim() ||
    buildOrderReceipt(ownerCtx.owner.id, requestedPlan);
  const purchasedPlanSnapshot = await resolvePlanSnapshot(requestedPlan, customPlan);

  const order = {
    owner_id: ownerCtx.owner.id,
    plan: requestedPlan,
    custom_plan_id: customPlan?.id ?? null,
    status: "created",
    amount_paise: amountDuePaise,
    currency: RAZORPAY_CURRENCY,
    receipt,
    notes: {
      owner_id: ownerCtx.owner.id,
      owner_email: ownerCtx.user.email ?? "",
      plan: requestedPlan,
      custom_plan_id: customPlan?.id ?? null,
      purchased_plan_id: purchasedPlanSnapshot.activePlanId,
      purchased_plan_name: purchasedPlanSnapshot.activePlanName,
      billing_cycle: billingCycle,
      previous_subscription_id: activeSubscription?.id ?? null,
      current_plan: activeSubscriptionPlan,
      current_plan_billing_cycle: activeBillingCycle,
      current_plan_ends_at: currentPlanEndsAt,
      plan_price_paise: newAmountPaise,
      previous_owner_credit_paise: currentOwnerCreditPaise,
      welcome_credit_paise: welcomeCreditPaise,
      proration_credit_paise: prorationCreditPaise,
      available_credit_paise: availableCreditPaise,
      credit_used_paise: creditUsedPaise,
      total_credit_applied_paise: creditUsedPaise,
      unused_credit_paise_after: leftoverCreditPaise,
      amount_due_paise: amountDuePaise,
      is_proration: prorationCreditPaise > 0,
    },
  };

  if (amountDuePaise === 0) {
    const { data, error } = await admin.from("payment_orders")
      .insert({ ...order, razorpay_order_id: `CREDIT-${crypto.randomUUID()}` })
      .select("id, owner_id, plan, razorpay_order_id, notes")
      .single();
    if (error || !data) {
      return NextResponse.json({ error: "Could not record the upgrade." }, { status: 500 });
    }
    return settleSubscriptionOrder(admin, data);
  }

  if (!Number.isFinite(amountDuePaise) || amountDuePaise < MINIMUM_AMOUNT_PAISE) {
    return NextResponse.json(
      {
        error: "Invalid plan amount configured.",
      },
      { status: 500 },
    );
  }

  const currency = RAZORPAY_CURRENCY;
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return NextResponse.json(
      {
        error:
          "Razorpay credentials are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
      },
      { status: 500 },
    );
  }

  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountDuePaise,
      currency,
      receipt,
      notes: {
        owner_id: ownerCtx.owner.id,
        owner_email: ownerCtx.user.email ?? "",
        plan: requestedPlan,
        billing_cycle: billingCycle,
        purchased_plan_id: purchasedPlanSnapshot.activePlanId,
        purchased_plan_name: purchasedPlanSnapshot.activePlanName,
        current_plan: activeSubscriptionPlan,
        current_plan_billing_cycle: activeBillingCycle,
        current_plan_ends_at: currentPlanEndsAt,
        welcome_credit_paise: welcomeCreditPaise,
        proration_credit_paise: prorationCreditPaise,
        amount_due_paise: amountDuePaise,
        is_proration: prorationCreditPaise > 0,
      },
    }),
    cache: "no-store",
  });

  const responseBody = await response.text().catch(() => "");
  let responseJson: {
    id?: string;
    amount?: number;
    currency?: string;
    error?: { code?: string; description?: string };
  } | null = null;

  try {
    responseJson = responseBody ? JSON.parse(responseBody) : null;
  } catch {
    responseJson = null;
  }

  if (response.status === 401 || response.status === 403) {
    return NextResponse.json(
      {
        error:
          responseJson?.error?.description ||
          "Razorpay authentication failed. Confirm your Razorpay API keys.",
      },
      { status: 401 },
    );
  }

  if (!response.ok || !responseJson?.id) {
    const razorpayMessage = responseJson?.error?.description;
    return NextResponse.json(
      {
        error:
          razorpayMessage ||
          `Failed to create Razorpay order. ${response.statusText || "Unknown error."}`,
      },
      { status: 500 },
    );
  }

  if (responseJson.amount !== amountDuePaise || responseJson.currency !== currency) {
    return NextResponse.json({ error: "Checkout price mismatch." }, { status: 502 });
  }
  const { error: orderError } = await admin.from("payment_orders")
    .insert({ ...order, razorpay_order_id: responseJson.id });
  if (orderError) {
    return NextResponse.json({ error: "Could not record the payment order. Please try again." }, { status: 500 });
  }

  return NextResponse.json({
    order_id: responseJson.id,
    amount: amountDuePaise,
    currency,
    plan: requestedPlan,
    key_id: keyId,
  });
}
