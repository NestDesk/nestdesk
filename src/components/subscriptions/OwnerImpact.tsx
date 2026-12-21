"use client";

import { useState } from "react";
import { ChevronDown, Megaphone, MessageCircle, ReceiptText, UserRoundCheck, Utensils, Wrench } from "lucide-react";
import type { OwnerImpactData } from "../../lib/owner-impact";
import { formatPlanAmount } from "../../lib/subscriptions";
import { Indicator } from "../ui/motion";

const periods = { all: "All time", month: "This month", cycle: "Current cycle" };

function count(value: number, singular: string) {
  return value.toLocaleString("en-IN") + " " + singular + (value === 1 ? "" : "s");
}

export function OwnerImpact({ impact }: { impact: OwnerImpactData }) {
  const [selected, setSelected] = useState<keyof typeof periods>("all");
  const period = impact.periods.find(({ key }) => key === selected) ?? impact.periods[0];
  const amounts = [
    { label: "Rent collected", value: period.rentPaise,
      detail: period.paymentCount == null ? null : count(period.paymentCount, "payment") + " recorded" },
    { label: "Expenses recorded", value: period.expensePaise,
      detail: period.expenseCount == null ? null : count(period.expenseCount, "expense") + " logged" },
    { label: "Credits applied", value: period.creditsUsedPaise,
      detail: period.welcomeSavingsPaise ? formatPlanAmount(period.welcomeSavingsPaise) + " welcome credit" : "On subscriptions" },
    { label: "Plan savings", value: period.savingsPaise, detail: "Welcome & yearly offers" },
  ];
  const activity = [
    { label: "Tenants onboarded", value: period.tenantCount, Icon: UserRoundCheck },
    { label: "Rent receipts", value: period.receiptCount, Icon: ReceiptText },
    { label: "Rent reminders sent", value: period.reminderCount, Icon: MessageCircle },
    { label: "Requests resolved", value: period.resolvedCount, Icon: Wrench },
    { label: "Notices published", value: period.noticeCount, Icon: Megaphone },
    { label: "Meals served", value: period.mealsServed, Icon: Utensils },
  ];

  return (
    <div className="owner-impact">
      <div className="impact-heading">
        <div>
          <h2>Your NestDesk Impact</h2>
          <p>
            {impact.memberDays != null && <>{count(impact.memberDays, "day")} with NestDesk · </>}
            All properties
          </p>
        </div>
        <div className="plan-cycle" role="group" aria-label="Impact period">
          {impact.periods.map(({ key }) => (
            <button key={key} type="button" aria-pressed={key === period.key} onClick={() => setSelected(key)}>
              {key === period.key && <Indicator className="cycle-indicator" id="impact-period" />}
              {periods[key]}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <dl className="impact-money">
          {amounts.map(({ label, value, detail }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value == null ? "—" : formatPlanAmount(value)}</dd>
              {value != null && <dd>{detail}</dd>}
            </div>
          ))}
        </dl>
        <dl className="impact-activity">
          {activity.map(({ label, value, Icon }) => (
            <div key={label}>
              <dt><Icon aria-hidden="true" />{label}</dt>
              <dd>{value?.toLocaleString("en-IN") ?? "—"}</dd>
            </div>
          ))}
        </dl>
        <p className="impact-date">{period.dateLabel} · IST</p>
      </div>
      <details className="impact-guide">
        <summary>How totals work <ChevronDown aria-hidden="true" /></summary>
        <p>Each period includes its full first day in India. Rent counts payments marked paid, by payment date. Receipts count those with a receipt number. Expenses include paid, pending and disputed bills across property and Food/Mess.</p>
        <p>Plan savings include welcome and yearly discounts. The welcome discount also appears in credits applied. Unused paid time and other account credits aren’t savings.</p>
        <p>Tenants count on first activation. Resolved requests are maintenance tickets raised in this period and now complete. Reminders count WhatsApp submissions, not confirmed deliveries. Meals count actual servings.</p>
        <p>A dash means that total couldn’t be loaded.</p>
      </details>
    </div>
  );
}
