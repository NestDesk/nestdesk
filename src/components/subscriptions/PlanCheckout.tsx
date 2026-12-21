"use client";

import Script from "next/script";
import { useState, type ReactNode } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { InstitutionSalesLeadDialog } from "../layout/InstitutionSalesLeadDialog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "../ui/dialog";
import { formatPlanAmount, formatPlanLabel, type BillingCycle, type OwnerPlan } from "../../lib/subscriptions";
import { formatDateInIndia } from "../../lib/date";

export type CheckoutActions = {
  isBuyingPlan: string | null;
  previewUpgrade: (planId: string, planName: string, customPlanId?: string) => void;
  contactSales: () => void;
};

export function PlanCheckout({ isYearly, enableCheckout, children }: {
  isYearly: boolean;
  enableCheckout: boolean;
  children: (actions: CheckoutActions) => ReactNode;
}) {
  const [isCheckoutScriptReady, setIsCheckoutScriptReady] = useState(false);
  const [isBuyingPlan, setIsBuyingPlan] = useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isLeadDialogOpen, setIsLeadDialogOpen] = useState(false);
  const [confirmingUpgrade, setConfirmingUpgrade] = useState(false);
  const [previewData, setPreviewData] = useState<{
    requestedPlan: OwnerPlan;
    customPlanId?: string | null;
    billingCycle: BillingCycle;
    currentPlan: OwnerPlan;
    currentPlanBillingCycle: BillingCycle;
    currentPlanAmountPaise: number;
    newPlanAmountPaise: number;
    currentOwnerCreditPaise: number;
    welcomeCreditPaise: number;
    prorationCreditPaise: number;
    availableCreditPaise: number;
    creditUsedPaise: number;
    leftoverCreditPaise: number;
    amountDuePaise: number;
    currentPlanEndsAt: string | null;
    requiresCheckout: boolean;
  } | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [selectedPlanName, setSelectedPlanName] = useState<string | null>(null);

  async function startRazorpayCheckout(
    planId: string,
    planName: string,
    orderData: {
      order_id: string;
      amount: number;
      currency: string;
      key_id: string;
    },
  ) {
    type RazorpayInstance = {
      on(
        event: "payment.failed",
        callback: (failure: { error?: { description?: string } }) => void,
      ): void;
      on(event: string, callback: (event: unknown) => void): void;
      open(): void;
    };
    type RazorpayConstructor = new (
      options: Record<string, unknown>,
    ) => RazorpayInstance;
    const Razorpay = (window as unknown as { Razorpay?: RazorpayConstructor })
      .Razorpay;
    if (!isCheckoutScriptReady || typeof Razorpay === "undefined") {
      toast.error("Razorpay checkout is not ready. Please refresh and try again.");
      return;
    }

    const razorpay = new Razorpay({
      key: orderData.key_id,
      amount: orderData.amount,
      currency: orderData.currency || "INR",
      name: "NestDesk",
      description: `${planName} plan subscription`,
      order_id: orderData.order_id,
      handler: async (response: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => {
        const verifyRes = await fetch("/api/verify-payment", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
            plan: planId,
          }),
        }).catch(() => null);

        const verifyData = (await verifyRes?.json().catch(() => null)) as {
          success?: boolean;
          error?: string;
        } | null;

        if (!verifyRes?.ok || !verifyData?.success) {
          toast.error(verifyData?.error || "We couldn’t confirm your payment.", {
            description: "Don’t pay again. Check billing history or contact support with payment ID " + response.razorpay_payment_id + ".",
            duration: 12000,
          });
          return;
        }

        toast.success("Subscription activated successfully.");
        window.location.reload();
      },
      modal: {
        ondismiss: () => {
          toast.message("Checkout closed before payment completion.");
        },
      },
      theme: {
        color: "#0a685c",
      },
    });

    razorpay.on(
      "payment.failed",
      (failure: { error?: { description?: string } }) => {
        toast.error(failure.error?.description || "Payment failed.");
      },
    );

    razorpay.open();
  }

  async function previewUpgrade(
    planId: string,
    planName: string,
    customPlanId?: string,
  ) {
    if (isBuyingPlan || confirmingUpgrade) return;
    setIsBuyingPlan(planId);
    setSelectedPlanId(planId);
    setSelectedPlanName(planName);

    try {
      const billingCycle = isYearly ? "yearly" : "monthly";
      const previewRes = await fetch("/api/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          plan: planId,
          billingCycle,
          preview: true,
          customPlanId,
        }),
      });

      const data = await previewRes.json().catch(() => null);
      if (!previewRes.ok || !data?.success) {
        throw new Error(data?.error || "Unable to preview plan upgrade.");
      }

      setPreviewData(data);
      setIsConfirmOpen(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not prepare upgrade preview.",
      );
    } finally {
      setIsBuyingPlan(null);
    }
  }

  async function confirmUpgrade() {
    if (!selectedPlanId || !previewData || confirmingUpgrade) return;
    if (previewData.requiresCheckout && !isCheckoutScriptReady) {
      toast.error("Razorpay checkout is not ready. Please refresh and try again.");
      return;
    }

    setConfirmingUpgrade(true);
    try {
      const response = await fetch("/api/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          plan: selectedPlanId,
          billingCycle: previewData.billingCycle,
          confirm: true,
          expectedWelcomePaise: previewData.welcomeCreditPaise,
          customPlanId: previewData.customPlanId ?? undefined,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || "Could not confirm upgrade.");
      }

      if (data?.requiresCheckout === false) {
        toast.success("Subscription upgraded successfully.");
        window.location.reload();
        return;
      }

      if (!data?.order_id || !data?.key_id || !data?.amount || !data?.currency) {
        throw new Error("Incomplete checkout order response.");
      }

      await startRazorpayCheckout(selectedPlanId, selectedPlanName ?? "", {
        order_id: data.order_id,
        amount: data.amount,
        currency: data.currency,
        key_id: data.key_id,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upgrade failed.");
    } finally {
      setConfirmingUpgrade(false);
      setIsConfirmOpen(false);
    }
  }

  return (
    <>
      {enableCheckout && (
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="afterInteractive"
          onReady={() => setIsCheckoutScriptReady(true)}
          onError={() => setIsCheckoutScriptReady(false)}
        />
      )}
      {children({ isBuyingPlan, previewUpgrade, contactSales: () => setIsLeadDialogOpen(true) })}
      <InstitutionSalesLeadDialog open={isLeadDialogOpen} onOpenChange={setIsLeadDialogOpen} />
      <Dialog open={isConfirmOpen} onOpenChange={(open) => !confirmingUpgrade && setIsConfirmOpen(open)}>
        <DialogContent className="max-w-md gap-5">
          <DialogHeader>
            <DialogTitle className="break-words">Upgrade to {selectedPlanName}</DialogTitle>
            <DialogDescription>
              Your new plan starts immediately. Only unused paid time counts toward your next upgrade.
            </DialogDescription>
          </DialogHeader>
          {previewData && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted px-4 py-3 text-sm">
                <span className="text-muted-foreground">Current plan</span>
                <div className="text-right">
                  <strong className="font-medium">
                    {formatPlanLabel(previewData.currentPlan)}
                    {previewData.currentPlan !== "free" && ` · ${previewData.currentPlanBillingCycle}`}
                  </strong>
                  {previewData.currentPlanEndsAt && (
                    <p className="text-xs text-muted-foreground">Ends {formatDateInIndia(previewData.currentPlanEndsAt)}</p>
                  )}
                </div>
              </div>
              <dl className="space-y-3 text-sm tabular-nums [&>div]:flex [&>div]:justify-between [&>div]:gap-3 [&_dd]:font-medium">
                <div>
                  <dt className="break-words">{selectedPlanName} · {previewData.billingCycle}</dt>
                  <dd>{formatPlanAmount(previewData.newPlanAmountPaise)}</dd>
                </div>
                {previewData.availableCreditPaise > 0 && (
                  <>
                    {previewData.welcomeCreditPaise > 0 && (
                      <div className="text-muted-foreground">
                        <dt>Welcome credit · first month</dt>
                        <dd>{formatPlanAmount(previewData.welcomeCreditPaise)}</dd>
                      </div>
                    )}
                    {previewData.currentOwnerCreditPaise > 0 && (
                      <div className="text-muted-foreground">
                        <dt>Other account credit</dt>
                        <dd>{formatPlanAmount(previewData.currentOwnerCreditPaise)}</dd>
                      </div>
                    )}
                    {previewData.prorationCreditPaise > 0 && (
                      <div className="text-muted-foreground">
                        <dt>Unused paid time</dt>
                        <dd>{formatPlanAmount(previewData.prorationCreditPaise)}</dd>
                      </div>
                    )}
                    <div className="text-primary">
                      <dt>Credit applied</dt>
                      <dd>−{formatPlanAmount(previewData.creditUsedPaise)}</dd>
                    </div>
                  </>
                )}
                <div className="items-center border-t pt-4 text-base font-semibold">
                  <dt>Due today</dt>
                  <dd className="text-2xl tracking-tight">{formatPlanAmount(previewData.amountDuePaise)}</dd>
                </div>
                {previewData.leftoverCreditPaise > 0 && (
                  <div className="text-xs text-muted-foreground">
                    <dt>Remaining credit after upgrade</dt>
                    <dd>{formatPlanAmount(previewData.leftoverCreditPaise)}</dd>
                  </div>
                )}
              </dl>
              {previewData.welcomeCreditPaise > 0 && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Welcome credit applies once. Renew at {formatPlanAmount(previewData.newPlanAmountPaise)}/month
                  or return to Free when this month ends. No automatic charges.
                </p>
              )}
              <p className="flex items-center gap-2 rounded-xl bg-accent p-3 text-xs text-accent-foreground">
                <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                {previewData.requiresCheckout
                  ? "Secure checkout with Razorpay. Invoice billed to NestDesk."
                  : "Your credit covers this upgrade. No payment required."}
              </p>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setIsConfirmOpen(false)} disabled={confirmingUpgrade}>
                  Cancel
                </Button>
                <Button onClick={confirmUpgrade} disabled={confirmingUpgrade}>
                  {confirmingUpgrade ? <><Loader2 className="animate-spin" /> Confirming…</>
                    : previewData.requiresCheckout ? "Continue to payment" : "Activate plan"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
