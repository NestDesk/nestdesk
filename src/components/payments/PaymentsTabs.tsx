import { Indicator } from "../ui/motion";
﻿import type { KeyboardEvent } from "react";
import { BarChart3, BookOpen, Receipt } from "lucide-react";
import { cn } from "../../lib/utils";

const views = [
  { id: "ledger", label: "Rent collection", icon: BookOpen },
  { id: "payments", label: "Payment history", icon: Receipt },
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
  }

  return (
    <div role="tablist" aria-label="Payment views" className="grid grid-cols-3 gap-1 rounded-xl border bg-muted/60 p-1.5 sm:inline-grid">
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
            "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-center text-xs font-semibold leading-tight focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-10 sm:flex-row sm:gap-2 sm:px-4 sm:text-sm",
            activeTab === id ? "text-foreground" : "text-muted-foreground hover:bg-background/70 hover:text-foreground",
          )}
        >
          {activeTab === id && <Indicator id="payment-selection" className="absolute inset-0 -z-10 rounded-lg bg-card shadow-soft ring-1 ring-border" />}
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          {label}
        </button>
      ))}
    </div>
  );
}
