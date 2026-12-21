import type { SupabaseClient } from "@supabase/supabase-js";
import type { BillingCycle, OwnerPlan } from "./subscriptions";

export const WELCOME_CREDIT_PAISE = 29_900;
export const WELCOME_CREDIT_DAYS = 30;

export type WelcomeCredit = {
  amountPaise: number;
  grantedAt: string;
  expiresAt: string;
  usedPaise: number;
  usedAt: string | null;
  subscriptionId: string | null;
};

// Only the authenticated owner's server-side loader supplies the admin client.
// A failed lookup must never silently change a discounted checkout to full price.
export async function getWelcomeCredit(
  admin: SupabaseClient,
  ownerId: string,
): Promise<WelcomeCredit | null> {
  const { data, error } = await admin.from("owner_welcome_credits")
    .select("amountPaise:amount_paise, grantedAt:granted_at, expiresAt:expires_at, usedPaise:used_paise, usedAt:used_at, subscriptionId:subscription_id")
    .eq("owner_id", ownerId)
    .maybeSingle<WelcomeCredit>();
  if (error) {
    console.error("Welcome credit lookup failed:", error.code);
    throw new Error("Could not check welcome credit. Please try again.");
  }
  return data;
}

export function availableWelcomePaise(credit: WelcomeCredit | null, now = Date.now()) {
  return credit && !credit.usedAt && !credit.usedPaise &&
    Date.parse(credit.grantedAt) <= now && now < Date.parse(credit.expiresAt)
    ? credit.amountPaise : 0;
}

export function isWelcomePlan(plan: OwnerPlan, cycle: BillingCycle) {
  return cycle === "monthly" && (plan === "starter" || plan === "micro" || plan === "pro");
}

export function welcomeAppliedToTerm(credit: WelcomeCredit | null, subscriptionId?: string): number {
  return subscriptionId && credit?.subscriptionId === subscriptionId ? credit.usedPaise : 0;
}

/** Available includes the welcome grant. Keep any sub-₹1 shortfall in regular credit. */
export function getAmountDuePaise(pricePaise: number, availableCreditPaise: number, welcomeCreditPaise = 0) {
  if (availableCreditPaise >= pricePaise) return 0;
  return Math.min(pricePaise - welcomeCreditPaise, Math.max(100, pricePaise - availableCreditPaise));
}

export function quoteSubscriptionCredits(params: {
  plan: OwnerPlan;
  cycle: BillingCycle;
  pricePaise: number;
  welcome: WelcomeCredit | null;
  ownerCreditPaise: number;
  prorationPaise: number;
  now: number;
}) {
  const { plan, cycle, pricePaise, welcome, ownerCreditPaise, prorationPaise, now } = params;
  // Spend the expiring grant first. Only ordinary credit can carry forward.
  const welcomeCreditPaise = isWelcomePlan(plan, cycle)
    ? Math.min(pricePaise, availableWelcomePaise(welcome, now)) : 0;
  const availableCreditPaise = welcomeCreditPaise + ownerCreditPaise + prorationPaise;
  const amountDuePaise = getAmountDuePaise(pricePaise, availableCreditPaise, welcomeCreditPaise);
  const creditUsedPaise = pricePaise - amountDuePaise;
  return {
    welcomeCreditPaise,
    availableCreditPaise,
    creditUsedPaise,
    leftoverCreditPaise: availableCreditPaise - creditUsedPaise,
    amountDuePaise,
  };
}
