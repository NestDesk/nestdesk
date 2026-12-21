"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight, Building2, Check, ChevronRight, Gift, Headphones, IdCard, Landmark, Loader2, LockKeyhole,
  ShieldCheck, Sparkles, Tag, Users,
} from "lucide-react";
import {
  formatPlanAmount, getCheckoutPrice, getPlanAmountPaiseForCycle, getPlanConfig, getPlanRank, PAID_PLAN_FEATURES,
  type OwnerPlan, type PlanDisplayConfig,
} from "../../lib/subscriptions";
import { getAmountDuePaise, isWelcomePlan, WELCOME_CREDIT_DAYS } from "../../lib/welcome-credit";
import { AlertBanner } from "../ui/alert-banner";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog";
import { Indicator } from "../ui/motion";
import { PlanArtwork } from "./PlanArtwork";
import { PlanCheckout } from "./PlanCheckout";
import type { PlanUsage } from "./SubscriptionsUsageClient";

type OwnerPlanProps = {
  mode?: "owner";
  currentPlan: OwnerPlan;
  currentCustomPlanId: string | null;
  usage: PlanUsage;
};

type PlanProps = {
  plans: PlanDisplayConfig[];
  checkoutUnavailable?: boolean;
  welcomeCreditPaise: number;
  unusedCreditPaise?: number;
} & (
  | OwnerPlanProps
  | { mode: "landing"; isLoggedIn: boolean }
);

const sharedFeatures = ["Tenant profiles & KYC", "Rent payments & receipts"];

function planCapacity(plan: PlanDisplayConfig) {
  const defaults = getPlanConfig(plan.id);
  return {
    properties: plan.maxProperties ?? defaults.maxProperties,
    tenants: plan.maxTenants ?? defaults.maxTenants,
  };
}

function upgradeMessage(usage: PlanUsage, next?: PlanDisplayConfig) {
  if (!next) return "Compare capacity and support across plans.";
  const remaining = usage.maxTenants - usage.tenantCount;
  const { tenants, properties } = planCapacity(next);
  if (remaining <= 0 && tenants > usage.tenantCount) {
    return `You’ve reached your tenant limit. Move to ${next.name} for up to ${tenants} tenants.`;
  }
  if (remaining > 0 && remaining <= 5 && tenants > usage.maxTenants) {
    return `Only ${remaining} tenant ${remaining === 1 ? "slot" : "slots"} left. Upgrade before your next move-in.`;
  }
  if (usage.propertyCount >= usage.maxProperties && properties > usage.propertyCount) {
    return `You’re at your property limit. Manage up to ${properties} properties with ${next.name}.`;
  }
  return `Move to ${next.name} for up to ${tenants.toLocaleString("en-IN")} tenants with occupancy, Food/Mess and reports included.`;
}

function CompareFeatures({ free, standard }: { free: PlanDisplayConfig; standard: PlanDisplayConfig[] }) {
  const base = planCapacity(free);
  const capacities = standard.map(planCapacity);
  const rows = [
    ["Properties", base.properties, Math.max(...capacities.map((plan) => plan.properties))],
    ["Active tenants", base.tenants, Math.max(...capacities.map((plan) => plan.tenants))],
    ...sharedFeatures.map((label) => [label, true, true] as const),
    ...PAID_PLAN_FEATURES.map((label) => [label, false, true] as const),
  ] as const;

  return (
    <Dialog>
      <DialogTrigger className="inline-flex items-center gap-0.5 rounded-md text-xs font-medium text-primary hover:underline">
        Compare with Free <ChevronRight className="size-3.5" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Free vs. paid plans</DialogTitle></DialogHeader>
        <table className="w-full text-center text-[13px]">
          <thead>
            <tr className="text-muted-foreground">
              <th className="pb-2 text-left font-medium">Features</th>
              <th className="px-2 pb-2 font-medium">Free</th>
              <th className="px-2 pb-2 font-medium">Paid</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, freeValue, paidValue]) => (
              <tr key={label} className="border-t">
                <th scope="row" className="py-2.5 text-left font-normal">{label}</th>
                <td>{typeof freeValue === "number" ? freeValue : freeValue ? "Yes" : "No"}</td>
                <td className="font-medium text-primary">
                  {typeof paidValue === "number" ? `Up to ${paidValue}` : "Yes"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">Limits vary by plan. Institution plans have custom limits.</p>
      </DialogContent>
    </Dialog>
  );
}

export function SubscriptionPlans(props: PlanProps) {
  const [isYearly, setIsYearly] = useState(false);
  const { plans, welcomeCreditPaise, unusedCreditPaise = 0, checkoutUnavailable = false } = props;
  const owner = props.mode === "landing" ? null : props;
  const freePlan = plans.find((plan) => plan.id === "free");
  const free = freePlan && owner?.currentPlan === "free"
    ? { ...freePlan, maxProperties: owner.usage.maxProperties, maxTenants: owner.usage.maxTenants }
    : freePlan;
  const standard = plans.filter((plan) => plan.id !== "institution" && plan.id !== "free");
  const cards = !owner && free ? [free, ...standard] : standard;
  const assigned = plans.find((plan) => plan.customPlanId);
  const institution = plans.find((plan) => plan.id === "institution" && !plan.customPlanId);
  const next = standard.find((plan) => {
    if (!owner) return plan.highlighted;
    const { currentPlan, usage } = owner;
    const capacity = planCapacity(plan);
    return getPlanRank(plan.id) > getPlanRank(currentPlan)
      && capacity.properties >= usage.propertyCount && capacity.tenants > usage.tenantCount;
  });
  const cycle = isYearly ? "yearly" : "monthly";
  const assignedPrice = assigned && getCheckoutPrice(assigned, cycle);
  const showWelcome = welcomeCreditPaise > 0 && !isYearly;
  const intro = showWelcome && !owner
    ? `${props.mode === "landing" && !props.isLoggedIn ? "New verified owners get" : "You have"} ${formatPlanAmount(welcomeCreditPaise)} off the first month of Starter, Micro or Pro. Redeem within ${WELCOME_CREDIT_DAYS} days of signup.`
    : isYearly && welcomeCreditPaise > 0
      ? "Yearly billing saves 10% on standard rates. Welcome credit is for monthly plans only."
      : owner ? upgradeMessage(owner.usage, next) : "Choose a plan based on how many properties and tenants you manage.";

  return (
    <PlanCheckout isYearly={isYearly} enableCheckout={!checkoutUnavailable && (props.mode !== "landing" || props.isLoggedIn)}>
      {({ isBuyingPlan, previewUpgrade, contactSales }) => {
        function planAction(plan: PlanDisplayConfig, freeFirstMonth = false) {
          const variant = plan === next || plan.customPlanId ? "default" : "outline";
          if (props.mode === "landing" && (!props.isLoggedIn || plan.id === "free")) {
            const cycleParam = isYearly && plan.id !== "free" ? "&billingCycle=yearly" : "";
            const href = props.isLoggedIn ? "/subscriptions" : `${plan.ctaHref}?plan=${plan.id}${cycleParam}`;
            return (
              <Button asChild className="tier-button" variant={variant}>
                <Link href={href}>
                  {props.isLoggedIn ? "View subscription" : freeFirstMonth ? `Try ${plan.name} free` : plan.ctaLabel} <ArrowRight />
                </Link>
              </Button>
            );
          }

          const current = owner?.currentPlan === plan.id && (!plan.customPlanId || owner.currentCustomPlanId === plan.customPlanId);
          const lower = !!owner && getPlanRank(plan.id) < getPlanRank(owner.currentPlan);
          const busy = isBuyingPlan === plan.id;
          const label = freeFirstMonth ? `Activate ${plan.name} free`
            : plan.customPlanId ? "Choose plan" : owner ? `Upgrade to ${plan.name}` : plan.ctaLabel;
          return (
            <Button
              className="tier-button"
              disabled={checkoutUnavailable || current || lower || !!isBuyingPlan || getCheckoutPrice(plan, cycle) == null}
              variant={variant}
              onClick={() => previewUpgrade(plan.id, plan.name, plan.customPlanId)}
            >
              {current ? <><Check /> Current plan</>
                : lower ? <><LockKeyhole /> Downgrade unavailable</>
                : busy ? <><Loader2 className="animate-spin" /> Preparing…</>
                : <>{label} <ArrowRight /></>}
            </Button>
          );
        }

        return (
          <section className="plan-picker" aria-labelledby="plan-heading">
            <div className="plan-picker-heading">
              <div>
                <h2 id="plan-heading">{owner && next ? "Choose your next plan" : "Plans & pricing"}</h2>
                <p>{intro}</p>
              </div>
              <div className="plan-cycle" role="group" aria-label="Billing cycle">
                {["Monthly", "Yearly"].map((label) => {
                  const yearly = label === "Yearly";
                  const selected = isYearly === yearly;
                  return (
                    <button key={label} type="button" aria-pressed={selected}
                      disabled={!!isBuyingPlan} onClick={() => setIsYearly(yearly)}>
                      {selected && <Indicator id="plan-cycle" className="cycle-indicator" />}
                      {label}
                      {yearly && standard.length > 0 && !assigned && <span className="yearly-discount">Save 10%</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {checkoutUnavailable && (
              <AlertBanner variant="warning">
                We couldn’t verify your welcome credit. Plan changes are paused so you don’t miss a discount.{" "}
                <button type="button" className="font-medium underline" onClick={() => window.location.reload()}>Try again</button>
              </AlertBanner>
            )}
            {assigned && (
              <div className="plan-offer assigned-offer">
                <Landmark aria-hidden="true" />
                <div className="flex-1">
                  <p className="text-xs font-semibold text-primary">Assigned to you</p>
                  <h3>{assigned.name}</h3>
                  <p>{assigned.description}</p>
                  <p>{assigned.maxProperties} properties · {assigned.maxTenants} tenants</p>
                </div>
                <div>
                  <strong>{assignedPrice == null ? "Unavailable" : formatPlanAmount(assignedPrice)}</strong>
                  <p>Billed {cycle}</p>
                </div>
                {planAction(assigned)}
              </div>
            )}

            {cards.length > 0 && (
              <div className="tier-grid">
                {cards.map((plan) => {
                  const isFree = plan.id === "free";
                  const { properties, tenants } = planCapacity(plan);
                  const monthly = getPlanAmountPaiseForCycle(plan.id, "monthly");
                  const yearly = getPlanAmountPaiseForCycle(plan.id, "yearly");
                  const saving = monthly * 12 - yearly;
                  const recommended = plan === next;
                  const available = !owner || getPlanRank(plan.id) > getPlanRank(owner.currentPlan);
                  const offer = available && showWelcome && isWelcomePlan(plan.id, cycle);
                  const price = offer ? getAmountDuePaise(monthly, welcomeCreditPaise + unusedCreditPaise, welcomeCreditPaise)
                    : isYearly ? Math.round(yearly / 12) : monthly;

                  return (
                    <article key={plan.id} className="tier-card" data-tier={plan.id} data-recommended={recommended}>
                      {recommended && <span className="tier-recommended"><Sparkles /> Recommended</span>}
                      <div className="tier-heading">
                        <PlanArtwork plan={plan.id} />
                        <h3>{plan.name}</h3>
                        <p className="tier-rate" key={cycle}>
                          <strong>{formatPlanAmount(price)}</strong>
                          {offer ? <s aria-label={`Regular monthly price ${formatPlanAmount(monthly)}`}>{formatPlanAmount(monthly)}</s> : " /mo"}
                        </p>
                        <p className="tier-term">
                          {offer ? <>First month · then {formatPlanAmount(monthly)}/mo</>
                            : isFree ? "No payment required" : isYearly ? `${formatPlanAmount(yearly)} billed yearly` : "Billed monthly"}
                        </p>
                      </div>
                      <ul className="tier-limits">
                        <li><Building2 /><span><b>{properties}</b> {properties === 1 ? "property" : "properties"}</span></li>
                        <li><Users /><span>Up to <b>{tenants.toLocaleString("en-IN")} tenants</b></span></li>
                        {isFree
                          ? <li><IdCard /><span>Tenant profiles, KYC &amp; rent receipts</span></li>
                          : <li><Headphones />{getPlanConfig(plan.id).support} support</li>}
                      </ul>
                      {planAction(plan, offer && price === 0)}
                      {available && saving > 0 && (
                        <div className="tier-savings">
                          {offer ? (
                            <span>
                              <Gift aria-hidden="true" />{formatPlanAmount(monthly - price)}
                              {props.mode === "landing" && !props.isLoggedIn ? " welcome offer" : " credit applied"}
                            </span>
                          ) : isYearly ? (
                            <span><Tag />You save {formatPlanAmount(saving)} a year</span>
                          ) : (
                            <button type="button" disabled={!!isBuyingPlan} onClick={() => setIsYearly(true)}>
                              <Tag /> Save {formatPlanAmount(saving)} with yearly billing
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            <div className="included-benefits">
              <div className="flex flex-wrap items-center justify-between gap-x-3 sm:justify-center">
                <h3>{owner && owner.currentPlan !== "free" ? "Included in your plan" : "Included in every paid plan"}</h3>
                {free && standard.length > 0 && <CompareFeatures free={free} standard={standard} />}
              </div>
              <ul>
                {[...sharedFeatures, ...PAID_PLAN_FEATURES].map((label) => (
                  <li key={label}><Check aria-hidden="true" /> {label}</li>
                ))}
              </ul>
            </div>
            {institution && (
              <div className="plan-offer">
                <Landmark aria-hidden="true" />
                <div className="flex-1">
                  <h3>{institution.name}</h3>
                  <p>Custom limits, dedicated onboarding and tailored reporting for larger portfolios.</p>
                </div>
                <Button variant="outline" onClick={contactSales}>Contact sales <ArrowRight /></Button>
              </div>
            )}
            <p className="checkout-note">
              <ShieldCheck aria-hidden="true" />
              Secure payments via Razorpay.
              {owner && " Unused credit applies automatically."}
              {owner && owner.currentPlan !== "free" && " Downgrades are available after your plan expires."}
            </p>
          </section>
        );
      }}
    </PlanCheckout>
  );
}
