import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "zod";

const settlementSchema = z.object({
  success: z.boolean(),
  starts_at: z.string().optional(),
  ends_at: z.string().optional(),
  alreadyProcessed: z.boolean().optional(),
});

// Payment fields come only from a verified Razorpay response or signed webhook.
// The database locks the owner and settles the order exactly once.
export async function settleSubscriptionOrder(
  admin: SupabaseClient,
  order: {
    id: string; owner_id: string; plan: string; razorpay_order_id: string;
    notes: Record<string, unknown> | null;
  },
  payment?: { id: string; signature?: string; createdAt?: number },
) {
  const { data: result, error } = await admin.rpc("settle_subscription_order", {
    p_owner_id: order.owner_id,
    p_order_id: order.id,
    p_payment_id: payment?.id ?? null,
    p_signature: payment?.signature ?? null,
    p_payment_created_at: payment?.createdAt ? new Date(payment.createdAt * 1000).toISOString() : null,
  });
  const { data } = settlementSchema.safeParse(result);
  if (error || !data) {
    console.error("Could not settle subscription order", order.id, error?.code);
    return NextResponse.json({
      error: payment ? "Payment received. We couldn’t confirm activation. Please contact support before paying again."
        : "Could not activate this plan. Please try again.",
    }, { status: 500 });
  }
  const audit = {
    owner_id: order.owner_id, record_id: order.id, table_name: "payment_orders",
    new_value: {
      plan: order.plan, razorpay_order_id: order.razorpay_order_id, razorpay_payment_id: payment?.id,
      starts_at: data.starts_at, ends_at: data.ends_at,
    },
  };
  if (!data.success) {
    // A different checkout may have consumed the credit or replaced the term.
    // Keep captured payments visible to the owner and support, never charge again.
    const { data: changed, error: reviewError } = await admin.from("payment_orders")
      .update(payment
        ? { razorpay_payment_id: payment.id, notes: { ...order.notes, payment_review: true } }
        : { status: "cancelled" })
      .eq("id", order.id).eq("status", "created").is("razorpay_payment_id", null)
      .select("id").maybeSingle();
    if (reviewError) {
      return NextResponse.json({ error: "Could not reconcile the order. Please contact support." }, { status: 500 });
    }
    if (payment && changed) {
      await admin.from("audit_logs").insert({ ...audit, action: "subscription_payment_review" });
    }
    if (payment && !payment.signature) return NextResponse.json({ received: true, review: true });
    return NextResponse.json({
      error: payment ? "Payment received, but your plan or credit changed. Contact support before paying again."
        : "Your credit or plan changed. Please review the updated price.",
    }, { status: 409 });
  }
  if (!data.alreadyProcessed) {
    const action = !payment ? "subscription_credit_applied"
      : payment.signature ? "subscription_payment_verified" : "subscription_payment_webhook";
    await admin.from("audit_logs").insert({ ...audit, action });
  }
  return NextResponse.json({
    ...data, plan: order.plan, status: "active", requiresCheckout: false,
  });
}
