import { Indicator } from "../ui/motion";
import type { KeyboardEvent } from "react";
import { BarChart3, BookOpen, Receipt } from "lucide-react";
import { cn } from "../../lib/utils";

const views = [
  { id: "ledger", label: "Rent collection", icon: BookOpen },
  { id: "payments", label: "History", icon: Receipt },
  { id: "summary", label: "Summary", icon: BarChart3 },
] as const;

export type PaymentsView = (typeof views)[number]["id"];

export function PaymentsTabs({ activeTab, onTabChange }: {
  activeTab: PaymentsView;
  onTabChange: (tab: PaymentsView) => void;
}) {
  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = {
      ArrowLeft: (index + views.length - 1) % views.length,
      ArrowRight: (index + 1) % views.length,
      Home: 0,
      End: views.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
    onTabChange(views[next].id);
  }

  return (
    <div role="tablist" aria-label="Payment views" className="payment-tabs">
      {views.map(({ id, label, icon: Icon }, index) => (
        <button
          key={id}
          type="button"
          id={`payment-${id}-tab`}
          role="tab"
          aria-controls={`payment-${id}-panel`}
          aria-selected={activeTab === id}
          tabIndex={activeTab === id ? 0 : -1}
          onClick={() => onTabChange(id)}
          onKeyDown={(event) => moveFocus(event, index)}
          className={cn(
            "relative inline-flex items-center justify-center gap-2 px-1 text-sm font-semibold",
            activeTab === id ? "text-primary" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {activeTab === id && <Indicator id="payment-selection" className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary" />}
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          {label}
        </button>
      ))}
    </div>
  );
}
