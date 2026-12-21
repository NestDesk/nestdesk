import type { ReactNode } from "react";
import { AlertCircle, ArrowDown, Building2, CalendarDays, Gift, ReceiptText, Users, Wallet } from "lucide-react";
import { formatDateInIndia, formatDateTimeInIndia } from "../../lib/date";
import { formatPlanAmount } from "../../lib/subscriptions";
import type { WelcomeCredit } from "../../lib/welcome-credit";
import { ProgressLine } from "../layout/OverviewMetrics";
import { ValueInfo } from "../ui/value-info";

export type PlanUsage = {
  propertyCount: number;
  tenantCount: number;
  maxProperties: number;
  maxTenants: number;
};

type SubscriptionsUsageClientProps = PlanUsage & {
  showBillingHistory?: boolean;
  currentPlanDisplayName: string;
  unusedCreditPaise: number;
  welcomeCredit?: WelcomeCredit | null;
  welcomeCreditPaise?: number;
  impact?: ReactNode;
  displayStartsOn?: string | null;
  displayExpiresOn: string | null;
  downgradeNote: string | null;
  gracePeriod: boolean;
};

function CardPattern() {
  return (
    <svg className="membership-pattern" viewBox="0 0 360 180" aria-hidden="true" fill="none">
      <g stroke="currentColor" strokeWidth=".75">
        {Array.from({ length: 30 }, (_, i) => (
          <path key={i} d={`M${i * 5 - 60} 200 C${190 + i * 5} ${184 - i * 5} ${176 + i * 4} ${24 + i * 5} 390 ${-14 + i * 3}`} />
        ))}
      </g>
      <path fill="#c0ffea" d="M268 25q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11m-34 28q1 6 6 7-5 0-6 7-1-7-6-7 5-1 6-7m75 71q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8" />
    </svg>
  );
}

export function SubscriptionsUsageClient({
  currentPlanDisplayName, propertyCount, tenantCount, maxProperties, maxTenants,
  unusedCreditPaise, welcomeCredit, welcomeCreditPaise = 0, impact,
  displayStartsOn, displayExpiresOn, downgradeNote, gracePeriod, showBillingHistory = true,
}: SubscriptionsUsageClientProps) {
  const usage = [
    { label: "Properties", count: propertyCount, max: maxProperties, Icon: Building2 },
    { label: "Active tenants", count: tenantCount, max: maxTenants, Icon: Users },
  ];
  const daysLeft = displayExpiresOn
    ? Math.ceil((Date.parse(displayExpiresOn) - Date.now()) / 86_400_000)
    : null;
  const totalDays = displayStartsOn && displayExpiresOn
    ? Math.round((Date.parse(displayExpiresOn) - Date.parse(displayStartsOn)) / 86_400_000)
    : null;
  const remaining = unusedCreditPaise + welcomeCreditPaise;

  return (
    <section className="subscription-overview" aria-label="Current plan and usage">
      <div className="membership-pass">
        <CardPattern />
        <p className="membership-eyebrow">Current plan</p>
        <div className="membership-title">
          <h2>{currentPlanDisplayName}</h2>
          <span>{gracePeriod ? "Grace period" : "Active"}</span>
        </div>
        <div className="membership-meta">
          <span>
            <CalendarDays aria-hidden="true" />
            {displayExpiresOn ? `Expires ${formatDateInIndia(displayExpiresOn)}` : "No expiry"}
          </span>
          <span>
            <Wallet aria-hidden="true" />
            <ValueInfo
              label="Available credit"
              detail={welcomeCreditPaise > 0
                ? `${formatPlanAmount(welcomeCreditPaise)} welcome credit applies first to monthly Starter, Micro or Pro. ${unusedCreditPaise > 0 ? `Your other ${formatPlanAmount(unusedCreditPaise)} stays available until used.` : "It can’t be transferred or withdrawn."}`
                : "Unused credit applies automatically at checkout. Any remaining balance stays on your account."}
            >
              {formatPlanAmount(remaining)} credit
            </ValueInfo>
          </span>
        </div>
        {daysLeft !== null && totalDays !== null && totalDays > 0 && (
          <p className="col-span-full text-xs text-emerald-100">
            {Math.max(0, totalDays - daysLeft)} of {totalDays} days used this billing period
          </p>
        )}
      </div>
      <div className="usage-panel">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h2>Plan usage</h2>
          {showBillingHistory && (
            <a href="#billing-history" className="billing-link">
              <ReceiptText aria-hidden="true" /> Billing history <ArrowDown aria-hidden="true" />
            </a>
          )}
        </div>
        <div className="usage-stats">
          {usage.map(({ label, count, max, Icon }) => (
            <div key={label} data-full={count >= max}>
              <p><Icon aria-hidden="true" />{label}</p>
              <div className="usage-quantity">
                <span>{count.toLocaleString("en-IN")}</span> / {max.toLocaleString("en-IN")}
              </div>
              <ProgressLine value={max > 0 ? (count / max) * 100 : count ? 100 : 0} />
            </div>
          ))}
        </div>
      </div>
      {impact && (
        <div className="usage-panel col-span-full">
          {impact}
          {welcomeCredit && (
            <div className="welcome-status" data-available={welcomeCreditPaise > 0}>
              <Gift aria-hidden="true" />
              {welcomeCreditPaise > 0 ? (
                <p>
                  <strong>{formatPlanAmount(welcomeCreditPaise)} welcome credit available.</strong>{" "}
                  Use it by {formatDateTimeInIndia(welcomeCredit.expiresAt)} IST for the first month of Starter, Micro or Pro.
                </p>
              ) : welcomeCredit.usedAt ? (
                <p>You used {formatPlanAmount(welcomeCredit.usedPaise)} in welcome credit on {formatDateInIndia(welcomeCredit.usedAt)}.</p>
              ) : (
                <p>Your {formatPlanAmount(welcomeCredit.amountPaise)} welcome credit expired unused on {formatDateInIndia(welcomeCredit.expiresAt)}.</p>
              )}
            </div>
          )}
        </div>
      )}
      {downgradeNote || (daysLeft !== null && daysLeft > 0 && daysLeft <= 7) ? (
        <p className="plan-expiry">
          <AlertCircle aria-hidden="true" />
          {downgradeNote ?? `Your plan expires ${daysLeft === 1 ? "within 24 hours" : `in ${daysLeft} days`}. After that, Free plan limits apply.`}
        </p>
      ) : null}
    </section>
  );
}
