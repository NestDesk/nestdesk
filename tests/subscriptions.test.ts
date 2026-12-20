import assert from "node:assert/strict";
import test from "node:test";
import {
  computeSubscriptionEndDate, formatPlanAmount, getCheckoutPrice,
  getOrderBillingCycle, getPlanDisplayConfig, getPlanAmountPaiseForCycle, isPaidPlan,
  listPlanDisplayConfigs, PAID_PLAN_FEATURES,
} from "../src/lib/subscriptions";

test("Food/Mess is a shared paid benefit, including Institution and excluding Free", () => {
  assert.ok(PAID_PLAN_FEATURES.includes("Food/Mess management"));
  for (const plan of listPlanDisplayConfigs()) {
    assert.equal(plan.features.some((feature) => feature.includes("Food/Mess")), isPaidPlan(plan.id), plan.id);
  }
});

test("standard card totals match the checkout charge without rounding each month", () => {
  for (const id of ["starter", "micro", "pro"] as const) {
    const plan = getPlanDisplayConfig(id);
    assert.equal(getCheckoutPrice(plan, "monthly"), getPlanAmountPaiseForCycle(id, "monthly"));
    assert.equal(getCheckoutPrice(plan, "yearly"), getPlanAmountPaiseForCycle(id, "yearly"));
  }
  const starter = getPlanDisplayConfig("starter");
  assert.equal(getCheckoutPrice(starter, "yearly"), 538920);
  assert.equal(formatPlanAmount(538920), "₹5,389.20");
  assert.equal(formatPlanAmount(49900), "₹499");
});

test("an assigned plan uses the exact annual quote, not a standard discount", () => {
  const custom = {
    ...getPlanDisplayConfig("institution"), customPlanId: "school",
    amountPaise: 250000, yearlyAmountPaise: 2820000,
  };
  assert.equal(getCheckoutPrice(custom, "monthly"), 250000);
  assert.equal(getCheckoutPrice(custom, "yearly"), 2820000);
  assert.equal(getCheckoutPrice({ ...custom, yearlyAmountPaise: 0 }, "yearly"), 0);
});

test("captured annual orders run for a year and legacy orders default to a month", () => {
  const start = new Date("2026-12-10T12:00:00Z");
  const yearly = getOrderBillingCycle({ billing_cycle: "yearly" });
  assert.equal(computeSubscriptionEndDate("pro", start, yearly).toISOString(), "2027-12-10T12:00:00.000Z");
  assert.equal(computeSubscriptionEndDate("starter", start, getOrderBillingCycle(null)).toISOString(), "2027-01-10T12:00:00.000Z");
});
