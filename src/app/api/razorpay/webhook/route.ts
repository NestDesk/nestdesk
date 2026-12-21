import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { settleSubscriptionOrder } from "../../../../lib/subscription-settlement";

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    payment?: {
      entity?: Record<string, unknown>;
    };
  };
};

const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET;
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

function verifyRazorpayWebhookSignature(
  rawBody: ArrayBuffer,
  razorpaySignature: string,
  webhookSecret: string,
) {
  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(Buffer.from(rawBody))
    .digest("hex");

  return expectedSignature === razorpaySignature;
}

export async function POST(request: NextRequest) {
  if (!RAZORPAY_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "Razorpay webhook secret is not configured." },
      { status: 500 },
    );
  }

  const razorpaySignature = request.headers.get("x-razorpay-signature");
  if (!razorpaySignature) {
    return NextResponse.json(
      { error: "Missing Razorpay webhook signature." },
      { status: 400 },
    );
  }

  const rawBody = await request.arrayBuffer();

  if (
    !verifyRazorpayWebhookSignature(
      rawBody,
      razorpaySignature,
      RAZORPAY_WEBHOOK_SECRET,
    )
  ) {
    return NextResponse.json(
      { error: "Webhook signature mismatch." },
      { status: 400 },
    );
  }

  const text = new TextDecoder().decode(rawBody);
  let payload: RazorpayWebhookPayload;
  try {
    payload = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  const event = payload.event;
  const paymentEntity = payload.payload?.payment?.entity;

  if (event !== "payment.captured" || !paymentEntity) {
    return NextResponse.json(
      { success: true, message: "Webhook received but not processed." },
      { status: 200 },
    );
  }

  const razorpayPaymentId = paymentEntity.id;
  const razorpayOrderId = paymentEntity.order_id;
  const amount = paymentEntity.amount;
  const currency = paymentEntity.currency;
  const status = paymentEntity.status;

  if (typeof razorpayPaymentId !== "string" || !razorpayPaymentId ||
      typeof razorpayOrderId !== "string" || !razorpayOrderId || typeof amount !== "number") {
    return NextResponse.json(
      { error: "Missing payment fields in webhook payload." },
      { status: 400 },
    );
  }

  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
    return NextResponse.json(
      { error: "Razorpay credentials are not configured." },
      { status: 500 },
    );
  }

  const admin = createAdminClient();
  const { data: paymentOrder, error: orderFetchError } = await admin
    .from("payment_orders")
    .select(
      "id, owner_id, plan, status, amount_paise, currency, razorpay_order_id, notes",
    )
    .eq("razorpay_order_id", razorpayOrderId)
    .maybeSingle();

  if (orderFetchError) {
    return NextResponse.json(
      { error: "Failed to fetch payment order." },
      { status: 500 },
    );
  }

  if (!paymentOrder) {
    return NextResponse.json({ error: "Payment order not found." }, { status: 404 });
  }

  if (paymentOrder.status !== "created") {
    return NextResponse.json(
      { success: true, message: "Payment order already processed." },
      { status: 200 },
    );
  }

  if (currency !== "INR" || paymentOrder.currency !== "INR") {
    return NextResponse.json({ error: "Currency mismatch." }, { status: 400 });
  }

  if (amount !== paymentOrder.amount_paise) {
    return NextResponse.json({ error: "Payment amount mismatch." }, { status: 400 });
  }

  if (status !== "captured") {
    return NextResponse.json({ error: "Payment is not captured." }, { status: 400 });
  }

  return settleSubscriptionOrder(admin, paymentOrder, {
    id: razorpayPaymentId,
    createdAt: typeof paymentEntity.created_at === "number" ? paymentEntity.created_at : undefined,
  });
}
