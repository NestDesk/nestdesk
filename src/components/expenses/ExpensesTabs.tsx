import { Indicator } from "../ui/motion";
import { BarChart3, Receipt } from "lucide-react";
import { cn } from "../../lib/utils";

type ExpensesTabsProps = {
  activeTab: "expense" | "summary";
  onTabChange: (tab: "expense" | "summary") => void;
};

export function ExpensesTabs({ activeTab, onTabChange }: ExpensesTabsProps) {
  return (
    <div className="border-b border-border/70">
      <div
        className="flex gap-5 sm:gap-7"
        role="tablist"
        aria-label="Expense views"
        onKeyDown={(event) => {
          const tabs = event.currentTarget.querySelectorAll("button");
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const target =
            event.key === "Home"
              ? tabs[0]
              : event.key === "End"
                ? tabs[1]
                : tabs[0] === event.target
                  ? tabs[1]
                  : tabs[0];
          target.focus();
          target.click();
        }}
      >
        <button
          type="button"
          role="tab"
          id="expense-tab"
          aria-controls="expense-panel"
          aria-selected={activeTab === "expense"}
          tabIndex={activeTab === "expense" ? 0 : -1}
          onClick={() => onTabChange("expense")}
          className={cn(
            "relative flex items-center gap-2 border-b-2 px-1 pb-3 pt-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
            activeTab === "expense"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
          )}
        >
          {activeTab === "expense" && (
            <Indicator
              id="expenses-selection"
              className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-primary"
            />
          )}
          <Receipt className="h-4 w-4" />
          Expense
        </button>
        <button
          type="button"
          role="tab"
          id="expense-summary-tab"
          aria-controls="expense-summary-panel"
          aria-selected={activeTab === "summary"}
          tabIndex={activeTab === "summary" ? 0 : -1}
          onClick={() => onTabChange("summary")}
          className={cn(
            "relative flex items-center gap-2 border-b-2 px-1 pb-3 pt-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
            activeTab === "summary"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
          )}
        >
          {activeTab === "summary" && (
            <Indicator
              id="expenses-selection"
              className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-primary"
            />
          )}
          <BarChart3 className="h-4 w-4" />
          Summary
        </button>
      </div>
    </div>
  );
}
