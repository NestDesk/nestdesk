import { useMemo } from "react";
import { useTheme } from "next-themes";
import { Building2, ChartNoAxesCombined, ChevronRight, Tags } from "lucide-react";
import { ProgressLine } from "../../../components/layout/OverviewMetrics";
import { periodLabel, type ExpenseRange } from "../../../components/expenses/ExpensePeriod";
import { buildExpenseReport } from "../../../lib/expense-report";
import { formatExpenseAmount, getExpenseCategoryLabel, type ExpenseCategory, type ExpenseDay } from "../../../lib/expenses";
import ExpenseDailyTrend, { formatTrendDate } from "./ExpenseDailyTrend";

function Breakdown<T extends string>({ items, total, onSelect }: {
  items: { id: T; label: string; total: number }[];
  total: number;
  onSelect: (id: T) => void;
}) {
  return (
    <ul>
      {items.map((item) => {
        const share = total ? item.total / total * 100 : 0;
        return (
          <li key={item.id}>
            <button type="button" onClick={() => onSelect(item.id)}>
              <span className="sr-only">View expenses for </span>
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 break-words">{item.label}</span>
                <span className="shrink-0 font-semibold">{formatExpenseAmount(item.total)}</span>
              </div>
              <div className="mt-1 flex items-center gap-3">
                <ProgressLine value={share} />
                <small>{share > 0 && share < 1 ? "<1" : Math.round(share)}%</small>
              </div>
              <ChevronRight aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function ExpenseReport({ rows, range, total, onProperty, onCategory }: {
  rows: ExpenseDay[];
  range: ExpenseRange;
  total: number;
  onProperty: (id: string) => void;
  onCategory: (category: ExpenseCategory) => void;
}) {
  const { resolvedTheme } = useTheme();
  const report = useMemo(() => buildExpenseReport(rows, range), [rows, range]);

  return (
    <div className="expense-report">
      <section className="expense-sheet col-span-full">
        <h3><ChartNoAxesCombined aria-hidden="true" />{report.interval} expenses<small>{periodLabel(range)}</small></h3>
        <ExpenseDailyTrend dailyTotals={report.trend} dailyPropertyTotals={report.propertyTrends}
          interval={report.interval} isDarkTheme={resolvedTheme === "dark"} />
        <details className="border-t p-3 text-sm">
          <summary className="cursor-pointer font-medium text-primary">View trend as a table</summary>
          <table className="mt-2 w-full text-left">
            <thead><tr><th scope="col">Period</th><th scope="col" className="text-right">Total</th></tr></thead>
            <tbody>{report.trend.map(({ date, total }) => (
              <tr key={date}>
                <th scope="row">{formatTrendDate(date, report.interval)}</th>
                <td className="text-right">{formatExpenseAmount(total)}</td>
              </tr>
            ))}</tbody>
          </table>
        </details>
      </section>
      <section className="expense-sheet">
        <h3><Tags aria-hidden="true" />By category</h3>
        <Breakdown total={total} onSelect={onCategory}
          items={report.categories.map((item) => ({ ...item, label: getExpenseCategoryLabel(item.id) }))} />
      </section>
      <section className="expense-sheet">
        <h3><Building2 aria-hidden="true" />By property</h3>
        <Breakdown total={total} items={report.properties} onSelect={onProperty} />
      </section>
    </div>
  );
}
