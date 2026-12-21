import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "../../../lib/supabase/server";
import { createAdminClient } from "../../../lib/supabase/admin";
import {
  isPaidPlan,
  normalizeOwnerPlan,
  OWNER_PLANS,
  type OwnerPlan,
} from "../../../lib/subscriptions";
import { settleSubscriptionOrder } from "../../../lib/subscription-settlement";
import { verifyRazorpayPaymentSignature } from "../../../lib/subscriptions-signature";

const RAZORPAY_CURRENCY = "INR" as const;

const verifySchema = z.object({
  razorpay_payment_id: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  plan: z.enum(OWNER_PLANS),
});

type RazorpayPaymentDetails = {
  created_at?: number;
  order_id: string;
  currency: string;
  amount: number;
  status: string;
};

function isRazorpayPaymentDetails(value: unknown): value is RazorpayPaymentDetails {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Record<string, unknown>).order_id === "string" &&
    typeof (value as Record<string, unknown>).currency === "string" &&
    typeof (value as Record<string, unknown>).amount === "number" &&
    typeof (value as Record<string, unknown>).status === "string"
  );
}

async function fetchRazorpayPaymentDetails(paymentId: string) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Razorpay credentials are not configured.");
  }

  const response = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
    method: "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
    },
    cache: "no-store",
  });

  const responseBody = await response.text().catch(() => "");
  if (!response.ok) {
    throw new Error(
      `Razorpay payment fetch failed: ${response.status} ${response.statusText}`,
    );
  }

  return responseBody ? JSON.parse(responseBody) : null;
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
    .select("id, plan")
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
    admin,
    owner,
  };
}

export async function POST(request: NextRequest) {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return NextResponse.json(
      { error: "Razorpay credentials are not configured." },
      { status: 500 },
    );
  }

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

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Missing required payment fields.",
      },
      { status: 400 },
    );
  }

  const plan: OwnerPlan = normalizeOwnerPlan(parsed.data.plan);

  if (!isPaidPlan(plan)) {
    return NextResponse.json(
      { error: "This plan cannot be verified through online payment." },
      { status: 400 },
    );
  }

  const { data: paymentOrder, error: orderFetchError } = await ownerCtx.admin
    .from("payment_orders")
    .select(
      "id, owner_id, plan, status, amount_paise, razorpay_order_id, razorpay_payment_id, currency, notes",
    )
    .eq("owner_id", ownerCtx.owner.id)
    .eq("razorpay_order_id", parsed.data.razorpay_order_id)
    .maybeSingle();

  if (orderFetchError) {
    return NextResponse.json(
      { error: "Failed to verify payment order." },
      { status: 500 },
    );
  }

  if (!paymentOrder) {
    return NextResponse.json(
      { error: "Payment order not found for this owner." },
      { status: 400 },
    );
  }

  if (paymentOrder.status !== "created" &&
      !(paymentOrder.status === "paid" && paymentOrder.razorpay_payment_id === parsed.data.razorpay_payment_id)) {
    return NextResponse.json(
      { error: "Payment order has already been processed." },
      { status: 400 },
    );
  }

  if (paymentOrder.plan !== plan) {
    return NextResponse.json({ error: "Payment plan mismatch." }, { status: 400 });
  }

  const isValidSignature = verifyRazorpayPaymentSignature({
    razorpayOrderId: parsed.data.razorpay_order_id,
    razorpayPaymentId: parsed.data.razorpay_payment_id,
    razorpaySignature: parsed.data.razorpay_signature,
    keySecret,
  });

  if (!isValidSignature) {
    return NextResponse.json(
      { error: "Payment signature mismatch." },
      { status: 400 },
    );
  }

  let paymentDetails: unknown = null;

  try {
    paymentDetails = await fetchRazorpayPaymentDetails(
      parsed.data.razorpay_payment_id,
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch Razorpay payment details.",
      },
      { status: 500 },
    );
  }

  if (
    !isRazorpayPaymentDetails(paymentDetails) ||
    paymentDetails.order_id !== parsed.data.razorpay_order_id ||
    paymentOrder.currency !== RAZORPAY_CURRENCY ||
    paymentDetails.currency !== RAZORPAY_CURRENCY ||
    paymentDetails.amount !== paymentOrder.amount_paise ||
    paymentDetails.status !== "captured"
  ) {
    return NextResponse.json(
      { error: "Razorpay payment record failed validation." },
      { status: 400 },
    );
  }

  return settleSubscriptionOrder(ownerCtx.admin, paymentOrder, {
    id: parsed.data.razorpay_payment_id,
    signature: parsed.data.razorpay_signature,
    createdAt: paymentDetails.created_at,
  });
}
