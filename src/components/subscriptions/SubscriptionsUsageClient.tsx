import { AlertCircle, ArrowDown, Building2, CalendarDays, ReceiptText, Users, Wallet } from "lucide-react";
import { formatDateInIndia } from "../../lib/date";
import { formatPlanAmount } from "../../lib/subscriptions";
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
  unusedCreditPaise, displayExpiresOn, downgradeNote, gracePeriod, showBillingHistory = true,
}: SubscriptionsUsageClientProps) {
  const usage = [
    { label: "Properties", count: propertyCount, max: maxProperties, Icon: Building2 },
    { label: "Active tenants", count: tenantCount, max: maxTenants, Icon: Users },
  ];
  const daysLeft = displayExpiresOn
    ? Math.ceil((Date.parse(displayExpiresOn) - Date.now()) / 86_400_000)
    : null;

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
              detail="This balance is automatically applied to your next plan purchase. Any credit left over stays on your account."
            >
              {formatPlanAmount(unusedCreditPaise)} credit
            </ValueInfo>
          </span>
        </div>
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
      {downgradeNote || (daysLeft !== null && daysLeft > 0 && daysLeft <= 7) ? (
        <p className="plan-expiry">
          <AlertCircle aria-hidden="true" />
          {downgradeNote ?? `Your plan expires ${daysLeft === 1 ? "within 24 hours" : `in ${daysLeft} days`}. After that, Free plan limits apply.`}
        </p>
      ) : null}
    </section>
  );
}
