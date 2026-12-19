"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "../ui/button";
import { PlanCheckout, type CheckoutActions } from "../subscriptions/PlanCheckout";
import { CheckCircle2, ChevronLeft, ChevronRight, CreditCard, Loader2, Tag } from "lucide-react";
import {
  getCheckoutPrice,
  listPlanDisplayConfigs,
  type PlanDisplayConfig,
} from "../../lib/subscriptions";

function formatINR(n: number): string {
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

type AssignedCustomPlanPayload = {
  id?: string;
  name?: string;
  description?: string | null;
  monthly_price_paise?: number;
  yearly_price_paise?: number;
  max_properties?: number;
  max_tenants?: number;
};

function mergeAssignedCustomPlan(
  plans: PlanDisplayConfig[],
  assignedCustomPlan?: AssignedCustomPlanPayload | null,
): PlanDisplayConfig[] {
  if (!assignedCustomPlan?.id) {
    return plans;
  }

  const institutionBase = listPlanDisplayConfigs().find(
    (plan) => plan.id === "institution",
  );
  if (!institutionBase) {
    return plans;
  }

  const assignedPlan: PlanDisplayConfig = {
    ...institutionBase,
    name: assignedCustomPlan.name?.trim() || institutionBase.name,
    description:
      assignedCustomPlan.description?.trim() || institutionBase.description,
    amountPaise:
      typeof assignedCustomPlan.monthly_price_paise === "number"
        ? assignedCustomPlan.monthly_price_paise
        : institutionBase.amountPaise,
    yearlyAmountPaise: assignedCustomPlan.yearly_price_paise,
    isCustom: true,
    customPlanId: assignedCustomPlan.id,
    maxProperties:
      typeof assignedCustomPlan.max_properties === "number"
        ? assignedCustomPlan.max_properties
        : institutionBase.maxProperties,
    maxTenants:
      typeof assignedCustomPlan.max_tenants === "number"
        ? assignedCustomPlan.max_tenants
        : institutionBase.maxTenants,
  };

  const withoutSameCustomPlan = plans.filter(
    (plan) => !(plan.id === "institution" && plan.customPlanId === assignedPlan.id),
  );

  const freeIndex = withoutSameCustomPlan.findIndex((plan) => plan.id === "free");
  const institutionIndex = withoutSameCustomPlan.findIndex(
    (plan) => plan.id === "institution" && !plan.customPlanId,
  );

  if (freeIndex >= 0) {
    return [
      ...withoutSameCustomPlan.slice(0, freeIndex + 1),
      assignedPlan,
      ...withoutSameCustomPlan.slice(freeIndex + 1),
    ];
  }

  if (institutionIndex >= 0) {
    return [
      ...withoutSameCustomPlan.slice(0, institutionIndex + 1),
      assignedPlan,
      ...withoutSameCustomPlan.slice(institutionIndex + 1),
    ];
  }

  return [...withoutSameCustomPlan, assignedPlan];
}

type PricingPlansProps = {
  isLoggedIn?: boolean;
  title?: string;
  description?: string;
  id?: string;
};

export function PricingPlans(props: PricingPlansProps) {
  const [isYearly, setIsYearly] = useState(false);
  return (
    <PlanCheckout isYearly={isYearly}>
      {(actions) => (
        <PricingCarousel {...props} {...actions} isYearly={isYearly} setIsYearly={setIsYearly} />
      )}
    </PlanCheckout>
  );
}

function PricingCarousel({
  isLoggedIn = false, title, description, id, isYearly, setIsYearly,
  isBuyingPlan, previewUpgrade, contactSales,
}: PricingPlansProps & CheckoutActions & { isYearly: boolean; setIsYearly: (yearly: boolean) => void }) {
  const [planCards, setPlanCards] = useState(listPlanDisplayConfigs);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const updateScrollButtons = () => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    setCanScrollLeft(carousel.scrollLeft > 0);
    setCanScrollRight(
      carousel.scrollLeft + carousel.clientWidth < carousel.scrollWidth - 1,
    );
  };

  const scrollCarousel = (direction: "left" | "right") => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    const distance = Math.round(carousel.clientWidth * 0.8);
    carousel.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  useEffect(() => {
    let isMounted = true;

    fetch("/api/subscription-plans", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Failed to load plans");
        }

        const payload = (await response.json()) as {
          plans?: PlanDisplayConfig[];
          assignedCustomPlan?: AssignedCustomPlanPayload | null;
        };

        if (!isMounted || !payload.plans || payload.plans.length === 0) {
          return;
        }

        setPlanCards(
          mergeAssignedCustomPlan(payload.plans, payload.assignedCustomPlan),
        );
      })
      .catch(() => {
        if (isMounted) {
          setPlanCards((existing) =>
            existing.length > 0 ? existing : listPlanDisplayConfigs(),
          );
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const carousel = carouselRef.current;
    if (!carousel) return;

    carousel.addEventListener("scroll", updateScrollButtons, { passive: true });
    window.addEventListener("resize", updateScrollButtons);

    return () => {
      carousel.removeEventListener("scroll", updateScrollButtons);
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, []);

  return (
    <section id={id} className="bg-muted/20 py-4 sm:py-4">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        {title ? (
          <div className="mb-8 flex flex-col items-center text-center">
            <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {title}
            </h2>
            {description ? (
              <p className="mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
                {description}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mb-6 flex flex-col items-center gap-2">
          <div className="flex w-full max-w-sm items-center gap-1 rounded-full border border-border bg-background p-1 shadow-sm sm:w-auto">
            <button
              aria-pressed={!isYearly}
              onClick={() => setIsYearly(false)}
              className={`flex-1 min-h-10 rounded-full px-3 py-1.5 text-sm font-medium transition-colors sm:flex-none sm:px-4 ${
                !isYearly
                  ? "bg-primary text-primary-foreground shadow-soft"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Monthly
            </button>
            <button
              aria-pressed={isYearly}
              onClick={() => setIsYearly(true)}
              className={`flex-1 min-h-10 rounded-full px-3 py-1.5 text-sm font-medium transition-colors sm:flex-none sm:px-4 ${
                isYearly
                  ? "bg-primary text-primary-foreground shadow-soft"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Yearly
            </button>
          </div>
          {isYearly && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              <Tag className="h-3 w-3" />
              Yearly billing 10% additional discount
            </span>
          )}
        </div>

        <div className="relative">
          <div className="absolute inset-y-0 left-0 z-10 hidden items-center pl-1 md:flex">
            <Button
              variant="secondary"
              size="icon"
              onClick={() => scrollCarousel("left")}
              disabled={!canScrollLeft}
              aria-label="Scroll plans left"
              className="shadow-lg"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </div>

          <div
            ref={carouselRef}
            className="plan-rail flex items-start gap-4 overflow-x-auto pb-3 pt-4 snap-x snap-mandatory scroll-smooth"
          >
            {planCards.map((plan) => {
              const planId = plan.id;
              const name = plan.name;
              const planFeatures = plan.features;
              const cta = plan.ctaLabel;
              const ctaHref = plan.ctaHref;
              const highlighted = plan.highlighted;
              const isAssignedCustomInstitution = !!(
                planId === "institution" && plan.isCustom && plan.customPlanId
              );
              const monthly = (getCheckoutPrice(plan, "monthly") ?? 0) / 100;
              const isPaid = monthly > 0;
              const usesCustomYearly = Boolean(plan.customPlanId);
              const yearlyTotal = isYearly && isPaid
                ? (getCheckoutPrice(plan, "yearly") ?? 0) / 100
                : null;
              const activePrice = yearlyTotal === null ? monthly : yearlyTotal / 12;
              const ctaLinkHref = ctaHref.startsWith("tel:")
                ? ctaHref
                : isLoggedIn
                  ? "/subscriptions"
                  : `${ctaHref}?plan=${planId}`;
              const buttonText = isAssignedCustomInstitution ? "Choose" : cta;

              return (
                <div
                  key={`${name}-${plan.customPlanId ?? planId}`}
                  className={`plan-slide relative flex flex-col rounded-2xl border p-5 shadow-none snap-start ${
                    highlighted
                      ? "border-primary/50 bg-accent/50"
                      : "border-border bg-card"
                  }`}
                >
                  {highlighted && (
                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-primary/20 bg-background px-4 py-1 text-xs font-semibold text-primary ring-2 ring-background">
                      Most Popular
                    </span>
                  )}

                  <div className="mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-foreground">
                        {name}
                      </h3>
                      {plan.customPlanId ? (
                        <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                          Assigned plan
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="mb-4">
                    {!isPaid ? (
                      <div className="space-y-3">
                        <span className="text-3xl font-bold leading-none tracking-tight text-foreground">
                          {plan.isCustom ? "Custom" : "Free"}
                        </span>
                        {planId === "institution" && (
                          <p className="text-sm text-muted-foreground">
                            Pricing is tailored to your rollout and requirements.
                          </p>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="mb-2 space-y-2">
                          {!usesCustomYearly ? (
                            <div className="flex items-center gap-2 text-[18px] font-semibold">
                              <span className="line-through text-muted-foreground">
                                Rs.{monthly ? formatINR(monthly * 2 + 1) : ""}
                              </span>
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-800">
                               Early Bird : 50% off
                              </span>
                            </div>
                          ) : null}

                          <div className="flex items-baseline gap-1">
                            <span className="text-3xl font-bold leading-none tracking-tight text-foreground">
                              Rs.{activePrice ? formatINR(activePrice) : ""}
                            </span>
                            <span className="text-sm text-muted-foreground">
                              /month
                            </span>
                          </div>
                        </div>

                        {isYearly && yearlyTotal && (
                          <p className="mb-2 text-sm font-semibold text-foreground">
                            Rs.{formatINR(yearlyTotal)} billed yearly
                          </p>
                        )}
                        {plan.customPlanId &&
                        plan.maxProperties != null &&
                        plan.maxTenants != null ? (
                          <p className="text-sm text-muted-foreground">
                            Allowed {plan.maxProperties} properties ·{" "}
                            {plan.maxTenants} tenants
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>

                  <ul className="mb-6 flex-1 space-y-2">
                    {planFeatures.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span className="text-muted-foreground">
                          {f}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {planId === "institution" && !isAssignedCustomInstitution ? (
                    <Button type="button" className="w-full rounded-xl" onClick={contactSales}>
                      {buttonText}
                    </Button>
                  ) : isLoggedIn && (isPaid || isAssignedCustomInstitution) ? (
                    <Button
                      type="button"
                      className="w-full rounded-xl"
                      size="sm"
                      disabled={isBuyingPlan === planId}
                      onClick={() => previewUpgrade(planId, name, plan.customPlanId)}
                    >
                      {isBuyingPlan === planId ? (
                        <><Loader2 className="h-4 w-4 animate-spin" /> Processing...</>
                      ) : (
                        <><CreditCard className="h-4 w-4" /> {buttonText}</>
                      )}
                    </Button>
                  ) : (
                    <Button asChild className="w-full rounded-xl">
                      <Link href={ctaLinkHref}>{buttonText}</Link>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="absolute inset-y-0 right-0 z-10 hidden items-center pr-1 md:flex">
            <Button
              variant="secondary"
              size="icon"
              onClick={() => scrollCarousel("right")}
              disabled={!canScrollRight}
              aria-label="Scroll plans right"
              className="shadow-lg"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          Need a custom rollout for large operations? Contact support for an
          institution plan tailored to your property network.
        </p>
      </div>
    </section>
  );
}
