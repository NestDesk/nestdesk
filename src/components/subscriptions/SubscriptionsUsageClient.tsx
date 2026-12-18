"use client";

import { ValueInfo } from "../ui/value-info";
import { ProgressLine } from "../layout/OverviewMetrics";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { formatDateInIndia } from "../../lib/date";

type SubscriptionsUsageClientProps = {
  currentPlanDisplayName?: string;
  propertyCount: number;
  tenantCount: number;
  maxProperties: number;
  maxTenants: number;
  unusedCreditPaise?: number;
  displayExpiresOn?: string | null;
  downgradeNote?: string | null;
};

function formatDate(value: string | null) {
  return formatDateInIndia(value, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function SubscriptionsUsageClient({
  currentPlanDisplayName,
  propertyCount,
  tenantCount,
  maxProperties,
  maxTenants,
  unusedCreditPaise = 0,
  displayExpiresOn,
  downgradeNote,
}: SubscriptionsUsageClientProps) {
  return (
    <div className="space-y-2">
      <Card className="rounded-2xl bg-card">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
          <CardTitle className="text-base font-semibold">Current plan limits</CardTitle>
          {currentPlanDisplayName && (
            <ValueInfo
              label="How upgrades work"
              className="rounded-full bg-accent px-3 text-sm text-primary"
              detail="Upgrades start immediately. Unused days are credited toward the new charge. If the balance due is zero, no payment is required. Downgrades are blocked while a subscription is active."
            >
              {currentPlanDisplayName}
            </ValueInfo>
          )}
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Properties</p>
            <p className="break-words text-base font-semibold tracking-tight text-foreground">
              <ValueInfo
                label="Properties"
                detail="Properties in use compared with the limit on your current plan."
              >
                {propertyCount}/{maxProperties}
              </ValueInfo>
            </p>
            {maxProperties > 0 && <ProgressLine value={(propertyCount / maxProperties) * 100} />}
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Tenants</p>
            <p className="break-words text-base font-semibold tracking-tight text-foreground">
              <ValueInfo
                label="Tenants"
                detail="Tenants in use compared with the limit on your current plan."
              >
                {tenantCount}/{maxTenants}
              </ValueInfo>
            </p>
            {maxTenants > 0 && <ProgressLine value={(tenantCount / maxTenants) * 100} />}
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Expires On</p>
            <p className="break-words text-base font-semibold tracking-tight text-foreground">
              {displayExpiresOn ? formatDate(displayExpiresOn) : "-"}
            </p>
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Credits</p>
            <p className="break-words text-base font-semibold tracking-tight text-foreground">
              <ValueInfo label="Credits" detail="Your unused credit balance.">
                ₹
                {(unusedCreditPaise / 100).toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </ValueInfo>
            </p>
          </div>
        </CardContent>
        {!downgradeNote && (
          <p className="px-5 pb-4 text-xs text-muted-foreground">
            Upgrades apply unused credit immediately. Downgrades are blocked during an active
            subscription.
          </p>
        )}
        {downgradeNote ? (
          <CardContent className="border-t border-border/70 pt-3">
            <div className="rounded-xl border border-amber-300/70 bg-amber-50/70 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/10 dark:text-amber-100">
              {downgradeNote}
            </div>
          </CardContent>
        ) : null}
      </Card>
    </div>
  );
}
