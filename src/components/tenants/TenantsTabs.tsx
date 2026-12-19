import { Indicator } from "../ui/motion";
import { BarChart3, RotateCcw, UsersRound } from "lucide-react";
import { cn } from "../../lib/utils";

type TenantsTabsProps = {
  total?: number;
  onReset?: () => void;
  activeTab: "tenants" | "summary";
  onTabChange: (tab: "tenants" | "summary") => void;
};

export function TenantsTabs({ activeTab, onTabChange, total, onReset }: TenantsTabsProps) {
  return (
    <div className="directory-tabs flex items-center justify-between gap-2 border-b">
      <div
        className="flex gap-4 sm:gap-7"
        role="tablist"
        aria-label="Tenant views"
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
          id="tenants-tab"
          aria-controls="tenants-panel"
          aria-selected={activeTab === "tenants"}
          tabIndex={activeTab === "tenants" ? 0 : -1}
          onClick={() => onTabChange("tenants")}
          className={cn(
            "relative flex items-center gap-2 border-b-2 px-1 pb-3 pt-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
            activeTab === "tenants"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
          )}
        >
          {activeTab === "tenants" && (
            <Indicator
              id="tenants-selection"
              className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-primary"
            />
          )}
          <UsersRound className="h-4 w-4" />
          Tenants
        </button>
        <button
          type="button"
          role="tab"
          id="summary-tab"
          aria-controls="summary-panel"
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
              id="tenants-selection"
              className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-primary"
            />
          )}
          <BarChart3 className="h-4 w-4" />
          Summary
        </button>
      </div>
      {activeTab === "tenants" && (
        <div className="flex items-center gap-2 pb-1 text-xs text-muted-foreground">
          <span role="status" aria-atomic="true">
            {total != null && `${total.toLocaleString("en-IN")} ${total === 1 ? "tenant" : "tenants"}`}
          </span>
          {onReset && (
            <button
              type="button"
              className="inline-flex min-h-9 items-center gap-1 rounded-md px-1.5 font-medium text-primary hover:bg-accent"
              onClick={onReset}
              aria-label="Reset tenant search, filters and sorting"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" /> Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
}
