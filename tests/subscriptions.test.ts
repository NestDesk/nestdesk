import assert from "node:assert/strict";
import test from "node:test";
import {
  computeSubscriptionEndDate, formatPlanAmount, getCheckoutPrice,
  getOrderBillingCycle, getPlanDisplayConfig, getPlanAmountPaiseForCycle, isPaidPlan,
  getStarterProrationBasis, listPlanDisplayConfigs, PAID_PLAN_FEATURES,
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
  assert.equal(getCheckoutPrice(starter, "monthly"), 29900);
  assert.equal(getCheckoutPrice(starter, "yearly"), 322920);
  assert.equal(formatPlanAmount(322920), "₹3,229.20");
  assert.equal(formatPlanAmount(29900), "₹299");
});

test("Starter upgrades value the original term including credits applied at checkout", () => {
  assert.equal(getStarterProrationBasis("monthly", { amount_paise: 49900, notes: null }), 49900);
  assert.equal(getStarterProrationBasis("monthly", {
    amount_paise: 39900,
    notes: { total_credit_applied_paise: 10000, credit_used_paise: 10000 },
  }), 49900);
  assert.equal(getStarterProrationBasis("monthly", {
    amount_paise: 0, notes: { credit_used_paise: 49900 },
  }), 49900);
  assert.equal(getStarterProrationBasis("yearly", {
    amount_paise: 0, notes: { billing_cycle: "yearly", total_credit_applied_paise: 538920 },
  }), 538920);
});

test("new Starter purchases and unmatched orders cannot claim the old rate", () => {
  assert.equal(getStarterProrationBasis("monthly", { amount_paise: 29900, notes: null }), 29900);
  assert.equal(getStarterProrationBasis("yearly", { amount_paise: 322920, notes: null }), 322920);
  assert.equal(getStarterProrationBasis("monthly", null), 29900);
  assert.equal(getStarterProrationBasis("monthly", {
    amount_paise: 49900, notes: { billing_cycle: "yearly" },
  }), 29900);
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
