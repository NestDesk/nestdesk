import { BarChart3, Receipt, Repeat } from "lucide-react";
import { Indicator } from "../ui/motion";

export const expenseViews = [
  { id: "expenses", label: "Expenses", icon: Receipt },
  { id: "recurring", label: "Recurring", icon: Repeat },
  { id: "summary", label: "Summary", icon: BarChart3 },
] as const;

export type ExpenseView = (typeof expenseViews)[number]["id"];

export function ExpensesTabs({ activeTab, onTabChange, embedded }: {
  activeTab: ExpenseView;
  onTabChange: (tab: ExpenseView) => void;
  embedded?: boolean;
}) {
  return (
    <div className="expense-tabs" role="tablist" aria-label="Expense views">
      {expenseViews.map(({ id, icon: Icon, label }, index) => (
        <button
          type="button"
          key={id}
          role="tab"
          id={"expense-view-" + id + "-tab"}
          aria-controls={"expense-view-" + id + "-panel"}
          aria-selected={activeTab === id}
          tabIndex={activeTab === id ? 0 : -1}
          onClick={() => onTabChange(id)}
          onKeyDown={(event) => {
            const count = expenseViews.length;
            const next = {
              ArrowLeft: (index + count - 1) % count,
              ArrowRight: (index + 1) % count,
              Home: 0, End: count - 1,
            }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            event.currentTarget.parentElement?.querySelectorAll("button")[next].focus();
            onTabChange(expenseViews[next].id);
          }}
        >
          {activeTab === id && <Indicator id="expenses-selection" className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary" />}
          <Icon aria-hidden="true" />
          {embedded && id === "expenses" ? "Ledger" : label}
        </button>
      ))}
    </div>
  );
}
