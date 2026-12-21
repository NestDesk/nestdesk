import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { POST as verifyPayment } from "../src/app/api/verify-payment/route";
import { POST as createOrder } from "../src/app/api/create-order/route";
import { getPlanAmountPaiseForCycle, type BillingCycle, type OwnerPlan } from "../src/lib/subscriptions";
import {
  availableWelcomePaise, quoteSubscriptionCredits, welcomeAppliedToTerm, type WelcomeCredit,
} from "../src/lib/welcome-credit";

const now = Date.now();
const gift: WelcomeCredit = {
  amountPaise: 29900, grantedAt: new Date(now - 60_000).toISOString(),
  expiresAt: new Date(now + 30 * 86400000 - 60_000).toISOString(),
  usedAt: null, usedPaise: 0, subscriptionId: null,
};
const redeemed = { ...gift, usedAt: new Date(now).toISOString(), usedPaise: 29900, subscriptionId: "term" };

function quote(plan: OwnerPlan, ownerCreditPaise = 0, cycle: BillingCycle = "monthly", welcome: WelcomeCredit | null = gift) {
  return quoteSubscriptionCredits({
    plan, cycle, pricePaise: plan === "institution" ? 200000 : getPlanAmountPaiseForCycle(plan, cycle),
    welcome, ownerCreditPaise, prorationPaise: 0, now,
  });
}

test("welcome credit applies once to monthly Starter, Micro or Pro only", () => {
  assert.equal(quote("starter").amountDuePaise, 0);
  assert.equal(quote("micro").amountDuePaise, 65000);
  assert.equal(quote("pro").amountDuePaise, 110000);
  assert.equal(quote("starter", 1000, "yearly").amountDuePaise, 321920);
  assert.equal(quote("institution", 1000).amountDuePaise, 199000);
  assert.equal(quote("free").welcomeCreditPaise, 0);
  assert.equal(quote("starter", 0, "monthly", redeemed).amountDuePaise, 29900);
  assert.equal(quote("starter", 0, "monthly", null).amountDuePaise, 29900);
});

test("the grant expires at the deadline and never becomes refundable time on a different term", () => {
  const deadline = Date.parse(gift.expiresAt);
  assert.equal(availableWelcomePaise(gift, deadline - 1), 29900);
  assert.equal(availableWelcomePaise(gift, deadline), 0);
  assert.equal(availableWelcomePaise(redeemed), 0);
  assert.equal(welcomeAppliedToTerm(redeemed, "term"), 29900);
  assert.equal(welcomeAppliedToTerm(redeemed, "renewal"), 0);
});

test("welcome is spent before ordinary credit and small remaining balances are preserved", () => {
  assert.deepEqual(quote("micro", 15000), {
    availableCreditPaise: 44900, welcomeCreditPaise: 29900, creditUsedPaise: 44900,
    leftoverCreditPaise: 0, amountDuePaise: 50000,
  });
  assert.equal(quote("starter", 15000).leftoverCreditPaise, 15000);
  assert.equal(quote("micro", 64980).amountDuePaise, 100);
  assert.equal(quote("micro", 64980).leftoverCreditPaise, 80);
  assert.equal(quote("micro", 15000, "monthly", { ...gift, expiresAt: gift.grantedAt }).amountDuePaise, 79900);
});

function useTestSession(t: TestContext) {
  const previous = process.env;
  process.env = { ...previous, NEXT_PUBLIC_SUPABASE_URL: "https://test.invalid", NEXT_PUBLIC_SUPABASE_ANON_KEY: "mock",
    SUPABASE_SERVICE_ROLE_KEY: "mock", RAZORPAY_KEY_ID: "test-id", RAZORPAY_KEY_SECRET: "test-only",
    RAZORPAY_WEBHOOK_SECRET: "test-hook" };
  t.after(() => { process.env = previous; });
  const user = { id: "user", email: "owner@example.invalid" };
  const session = { user, access_token: "test", refresh_token: "test", expires_at: Math.floor(now / 1000) + 3600 };
  t.mock.method(require("next/headers"), "cookies", async () => ({
    getAll: () => [{ name: "sb-test-auth-token", value: JSON.stringify(session) }], set: () => {},
  }));
  return user;
}

test("a missing welcome table preserves usage and history, but never triggers full-price checkout", async (t) => {
  const user = useTestSession(t);
  // The Node test runner doesn't load Next's CSS or JSX transforms.
  const originalReact = Reflect.get(globalThis, "React");
  Reflect.set(globalThis, "React", require("react"));
  const originalCss = require.extensions[".css"];
  require.extensions[".css"] = () => {};
  t.after(() => {
    if (originalReact) Reflect.set(globalThis, "React", originalReact);
    else Reflect.deleteProperty(globalThis, "React");
    if (originalCss) require.extensions[".css"] = originalCss;
    else delete require.extensions[".css"];
  });
  const { default: SubscriptionsPage } = require("../src/app/(dashboard)/subscriptions/page");
  const log = t.mock.method(console, "error", (..._args: unknown[]) => {});
  let missing = true;
  t.mock.method(globalThis, "fetch", async (input: string) => {
    switch (new URL(input).pathname) {
      case "/auth/v1/user": return Response.json(user);
      case "/rest/v1/owners": return Response.json([{ id: "owner", plan: "free", unused_credit_paise: 15000 }]);
      case "/rest/v1/owner_welcome_credits":
        return missing ? Response.json({ code: "PGRST205", message: "Table missing" }, { status: 404 }) : Response.json([]);
      default: return Response.json([]);
    }
  });
  const html = renderToStaticMarkup(await SubscriptionsPage());
  assert.match(html, /Your NestDesk Impact/);
  assert.match(html, /Billing history/);
  assert.match(html, /₹150 credit/);
  assert.match(html, /Plan changes are paused/);
  assert.ok(log.mock.calls.some(({ arguments: args }) => args.includes("PGRST205")));
  const response = await createOrder(new NextRequest("https://test.invalid/api/create-order", {
    method: "POST", body: JSON.stringify({ plan: "starter", confirm: true }),
  }));
  assert.equal(response.status, 503);
  missing = false;
  const restored = renderToStaticMarkup(await SubscriptionsPage());
  assert.doesNotMatch(restored, /Plan changes are paused/);
  assert.match(restored, /Upgrade to Starter/);
});

test("checkout confirms a free month without Razorpay, and never redeems on preview or order creation", async (t) => {
  const user = useTestSession(t);
  const inserted: Array<{ amount_paise: number; notes: Record<string, number> }> = [];
  const settlements: Array<{ p_owner_id: string; p_payment_id: string | null }> = [];
  const charges: number[] = [];
  let grant: WelcomeCredit = gift;
  let activePlan: "starter" | "micro" | null = null;
  t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const { pathname, searchParams } = new URL(input);
    const body = init.body && JSON.parse(String(init.body));
    switch (pathname) {
      case "/auth/v1/user": return Response.json(user);
      case "/rest/v1/owners": return Response.json([{ id: "owner", plan: "free", unused_credit_paise: 15000 }]);
      case "/rest/v1/subscriptions": return Response.json(activePlan ? [{
        id: "term", plan: activePlan, status: "active",
        starts_at: new Date(now - 15 * 86400000).toISOString(),
        ends_at: new Date(now + 15 * 86400000).toISOString(),
      }] : []);
      case "/rest/v1/owner_welcome_credits":
        assert.equal(searchParams.get("owner_id"), "eq.owner");
        return Response.json([grant]);
      case "/rest/v1/subscription_plans": return Response.json([]);
      case "/rest/v1/payment_orders":
        inserted.push(body);
        return Response.json({ ...body, id: "order" });
      case "/rest/v1/rpc/settle_subscription_order":
        settlements.push(body);
        return Response.json({ success: true });
      case "/rest/v1/audit_logs": return new Response(null, { status: 201 });
      case "/v1/orders":
        charges.push(body.amount);
        return Response.json({ id: "order_paid", currency: "INR", amount: body.amount });
      default: throw new Error("Unexpected request: " + pathname);
    }
  });
  const post = (body: object) => createOrder(new NextRequest("https://test.invalid/api/create-order", {
    method: "POST", body: JSON.stringify(body),
  }));
  const preview = await post({ plan: "starter", preview: true });
  assert.equal(preview.status, 200);
  assert.equal((await preview.json()).amountDuePaise, 0);
  assert.equal((await post({ plan: "starter" })).status, 400);
  assert.equal(inserted.length, 0);
  assert.equal((await post({ plan: "micro", confirm: true, expectedWelcomePaise: 29900 })).status, 200);
  assert.deepEqual(charges, [50000]);
  assert.equal(inserted[0].notes.welcome_credit_paise, 29900);
  assert.equal(inserted[0].notes.total_credit_applied_paise, 44900);
  assert.equal(settlements.length, 0);
  const free = await post({ plan: "starter", confirm: true, expectedWelcomePaise: 29900 });
  assert.equal((await free.json()).requiresCheckout, false);
  assert.equal(inserted[1].amount_paise, 0);
  assert.equal(inserted[1].notes.unused_credit_paise_after, 15000);
  assert.equal(settlements.length, 1);
  assert.equal(settlements[0].p_payment_id, null);
  assert.equal(settlements[0].p_owner_id, "owner");
  grant = redeemed;
  assert.equal((await post({ plan: "micro", confirm: true, expectedWelcomePaise: 29900 })).status, 409);
  assert.deepEqual(charges, [50000]);
  activePlan = "starter";
  const fromFreeMonth = await (await post({ plan: "micro", preview: true })).json();
  assert.equal(fromFreeMonth.prorationCreditPaise, 0);
  assert.equal(fromFreeMonth.amountDuePaise, 79900);
  activePlan = "micro";
  const fromDiscountedMonth = await (await post({ plan: "pro", preview: true })).json();
  assert.equal(fromDiscountedMonth.prorationCreditPaise, 32500);
  assert.equal(fromDiscountedMonth.amountDuePaise, 92400);
});

test("captured webhook and browser callback settle the same order, without a second audit or debit", async (t) => {
  useTestSession(t);
  const { POST: webhook } = await import("../src/app/api/razorpay/webhook/route");
  const order = {
    id: "order", owner_id: "owner", plan: "micro", status: "created", amount_paise: 50000,
    currency: "INR", razorpay_order_id: "order_paid", razorpay_payment_id: null as string | null,
    notes: { welcome_credit_paise: 29900, total_credit_applied_paise: 44900 },
  };
  const entity = {
    id: "pay_test", order_id: order.razorpay_order_id, amount: order.amount_paise,
    currency: "INR", status: "captured", created_at: Math.floor(now / 1000),
  };
  const audits: string[] = [];
  const rpc: Record<string, string>[] = [];
  t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const { pathname } = new URL(input);
    const body = init.body && JSON.parse(String(init.body));
    switch (pathname) {
      case "/auth/v1/user": return Response.json({ id: "user" });
      case "/rest/v1/owners": return Response.json([{ id: order.owner_id }]);
      case "/rest/v1/payment_orders": return Response.json([order]);
      case "/v1/payments/pay_test": return Response.json(entity);
      case "/rest/v1/rpc/settle_subscription_order": {
        rpc.push(body);
        if (order.status === "paid") return Response.json({ success: true, alreadyProcessed: true });
        order.status = "paid";
        order.razorpay_payment_id = body.p_payment_id;
        return Response.json({ success: true });
      }
      case "/rest/v1/audit_logs":
        audits.push(body.action);
        return new Response(null, { status: 201 });
      default: throw new Error("Unexpected request: " + pathname);
    }
  });
  function capture(amount: number) {
    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { ...entity, amount } } } });
    return webhook(new NextRequest("https://test.invalid/api/razorpay/webhook", {
      method: "POST", body, headers: { "x-razorpay-signature": createHmac("sha256", "test-hook").update(body).digest("hex") },
    }));
  }
  function verify(signature: string) {
    return verifyPayment(new NextRequest("https://test.invalid/api/verify-payment", {
      method: "POST", body: JSON.stringify({
        plan: order.plan, razorpay_order_id: entity.order_id,
        razorpay_payment_id: entity.id, razorpay_signature: signature,
      }),
    }));
  }
  assert.equal((await capture(49999)).status, 400);
  assert.equal((await verify("wrong")).status, 400);
  assert.equal(rpc.length, 0);
  assert.equal((await capture(50000)).status, 200);
  const signature = createHmac("sha256", "test-only").update("order_paid|pay_test").digest("hex");
  const result = await verify(signature);
  assert.equal((await result.json()).alreadyProcessed, true);
  assert.equal(rpc.length, 2);
  for (const call of rpc) {
    assert.equal(call.p_payment_id, entity.id);
    assert.equal(call.p_order_id, order.id);
    assert.equal(call.p_owner_id, order.owner_id);
    assert.equal(call.p_payment_created_at, new Date(entity.created_at * 1000).toISOString());
  }
  assert.deepEqual(audits, ["subscription_payment_webhook"]);
});
