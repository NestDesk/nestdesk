import { ArrowUpRight, BedDouble, Clock3, ReceiptText, TrendingDown, Users, Wrench, type LucideIcon } from "lucide-react";
import { getExpenseCategoryLabel } from "../../lib/expenses";
import { addMoney, type Overview } from "../../lib/reports/portfolio";
import { useReportFilters, type Filters } from "../../lib/reports/ReportFiltersContext";
import { money, percent, quantity } from "./ReportParts";

type Insight = {
  icon: LucideIcon;
  title: string;
  text: string;
  target: Partial<Filters>;
};

function insightsFor(report: Overview) {
  const { totals, dues, expenses, maintenance, categories, performance } = report;
  const aged = addMoney(dues.totalOverdue, -dues.bucket30);
  const net = addMoney(totals.income, -totals.paid);
  const movement = totals.moveIns - totals.moveOuts;
  const insights: Insight[] = [];
  if (net < 0) {
    insights.push({
      icon: TrendingDown, title: `${money(-net)} cash shortfall`,
      text: `Paid expenses exceeded rent collected in ${quantity(performance.filter((row) => row.paid > row.income).length, "property")}.`,
      target: { section: "expenses", status: "paid" },
    });
  } else if (performance.length > 1) {
    const loss = performance.filter((row) => row.paid > row.income).sort((left, right) => (left.income - left.paid) - (right.income - right.paid))[0];
    if (loss) insights.push({
      icon: TrendingDown, title: `${loss.name} ran a deficit`,
      text: `Paid expenses exceeded rent by ${money(addMoney(loss.paid, -loss.income))}, while the portfolio as a whole broke even or better.`,
      target: { section: "overview", hostelIds: [loss.id] },
    });
  }
  if (aged > 0) {
    const tenants = dues.buckets.slice(1).reduce((sum, bucket) => sum + bucket.count, 0);
    insights.push({
      icon: Clock3, title: `${money(aged)} on accounts over 30 days behind`,
      text: `${quantity(tenants, "tenant")} account${tenants === 1 ? "s" : ""} for ${percent(aged, totals.outstanding)}% of today’s unpaid rent.`,
      target: { section: "defaulters", group: "older" },
    });
  }
  const single = performance.length === 1;
  const locations = single ? report.floors : performance;
  const vacancy = locations.find((location) => location.availableBeds > totals.availableBeds / 2);
  if (locations.length > 1 && vacancy && vacancy.availableBeds > 1) {
    insights.push({
      icon: BedDouble, title: `${vacancy.name}: ${quantity(vacancy.availableBeds, "available bed")}`,
      text: `${percent(vacancy.availableBeds, totals.availableBeds)}% of the beds ready to rent are ${single ? "on this floor" : "at this property"}.`,
      target: { section: "occupancy", status: "available", ...(single ? { group: vacancy.id } : { hostelIds: [vacancy.id] }) },
    });
  }
  if (categories[0]?.value) {
    const largest = categories[0];
    insights.push({
      icon: ReceiptText, title: `${getExpenseCategoryLabel(largest.key)}: ${money(largest.value)}`,
      text: `Largest cost category, at ${percent(largest.value, expenses.all.amount)}% of recorded expenses.`,
      target: { section: "expenses", group: largest.key },
    });
  }
  if (totals.moveIns || totals.moveOuts) {
    insights.push({
      icon: Users, title: movement ? `Net ${movement > 0 ? "gain" : "loss"} of ${quantity(Math.abs(movement), "tenant")}` : "Move-ins matched move-outs",
      text: `${quantity(totals.moveIns, "arrival")} and ${quantity(totals.moveOuts, "departure")} in this period.`,
      target: { section: "tenants" },
    });
  }
  if (maintenance.total) {
    insights.push({
      icon: Wrench, title: maintenance.open ? `${quantity(maintenance.open, "request")} still open` : "No outstanding requests",
      text: `${maintenance.completed} of ${quantity(maintenance.total, "request")} raised in the period completed${maintenance.rejected ? `, ${maintenance.rejected} rejected` : ""}.`,
      target: { section: "maintenance", status: maintenance.open ? "unresolved" : "" },
    });
  }
  if (insights.length < 3 && totals.income > 0 && net >= 0) {
    insights.push({
      icon: ReceiptText, title: `${percent(net, totals.income)}% cash margin`,
      text: "Share of rent left after paid expenses.",
      target: { section: "balance-sheet" },
    });
  }
  return insights.slice(0, 4);
}

export function Insights({ report }: { report: Overview }) {
  const { navigate } = useReportFilters();
  const items = insightsFor(report);
  if (!items.length) return null;
  return (
    <section className="report-insights">
      <h3>Key insights</h3>
      <div className="report-panel">
        {items.map(({ icon: Icon, title, text, target }) => (
          <button key={title} onClick={() => navigate(target, target.status || target.group ? "records" : "top")}>
            <Icon aria-hidden="true" />
            <span><strong>{title}</strong><span>{text}</span></span>
            <ArrowUpRight aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}
