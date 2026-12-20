import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { requireMessPlan } from "../src/lib/food-mess-owner";
import type { SubscriptionRecord } from "../src/lib/subscriptions";

async function checkAccess(subscription: SubscriptionRecord | null, fail = false) {
  const requests: URL[] = [];
  const admin = createClient("https://example.invalid", "test", {
    global: {
      fetch: async (url) => {
        requests.push(new URL(String(url)));
        if (fail) return Response.json({ message: "Subscription lookup failed" }, { status: 400 });
        return Response.json(subscription ? [subscription] : []);
      },
    },
  });
  const denied = await requireMessPlan(admin, "owner-1");
  assert.equal(requests.length, 1);
  const [{ pathname, searchParams }] = requests;
  assert.equal(pathname, "/rest/v1/subscriptions");
  assert.equal(searchParams.get("owner_id"), "eq.owner-1");
  assert.equal(searchParams.get("status"), "in.(active,grace_period)");
  assert.equal(searchParams.get("order"), "starts_at.desc");
  assert.equal(searchParams.get("limit"), "1");
  return denied;
}

test("Food/Mess accepts current standard and institution subscriptions, including grace", async () => {
  for (const plan of ["starter", "micro", "pro", "institution"]) {
    assert.equal(await checkAccess({ plan, status: "active", ends_at: null }), null);
    assert.equal(await checkAccess({ plan, status: "grace_period", ends_at: "2999-01-01T00:00:00Z" }), null);
  }
});

test("Food/Mess does not grant access on a missing, free, unknown or ended plan", async () => {
  const subscriptions: (SubscriptionRecord | null)[] = [
    null,
    { plan: "free", status: "active" },
    { plan: "unknown", status: "active" },
    { plan: "pro", status: "expired" },
    { plan: "starter", status: "cancelled" },
    { plan: "institution", status: "active", ends_at: "2000-01-01T00:00:00Z" },
    { plan: "micro", status: "grace_period", ends_at: "2000-01-01T00:00:00Z" },
  ];
  for (const subscription of subscriptions) {
    const denied = await checkAccess(subscription);
    assert.equal(denied?.status, 403);
    assert.equal((await denied.json()).code, "PLAN_REQUIRED");
  }
});

test("subscription lookup errors fail closed without requesting an upgrade", async () => {
  const denied = await checkAccess(null, true);
  assert.equal(denied?.status, 500);
  assert.equal((await denied.json()).code, undefined);
});
