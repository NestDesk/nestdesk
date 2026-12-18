import type { ReactNode, SelectHTMLAttributes } from "react";
import { useId, useState } from "react";
import { CalendarDays, ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

export const paymentInputClass = "min-h-11 min-w-0 w-full rounded-lg border border-input bg-card px-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:px-3 sm:text-sm";

export function PaymentSelect({
  label,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 content-start gap-1 text-[13px] font-medium">
      <span>{label}</span>
      <select {...props} className={paymentInputClass}>{children}</select>
    </label>
  );
}

export function PaymentsFilters({
  children,
  search,
  description,
  scope,
  canReset,
  onReset,
}: {
  children: ReactNode;
  search?: { label: string; value: string; onChange: (value: string) => void };
  description: string;
  scope: string;
  canReset: boolean;
  onReset: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return (
    <section aria-label="Payment filters" className="payment-controls space-y-2">
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:gap-y-4 lg:grid-cols-12">
        {search && (
          <label className="col-span-2 grid min-w-0 content-start gap-1 text-[13px] font-medium lg:col-span-4">
            <span className="sr-only lg:not-sr-only">{search.label}</span>
            <span className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                maxLength={200}
                placeholder={search.label}
                value={search.value}
                onChange={(event) => search.onChange(event.target.value)}
                className="h-11 pl-9 text-base sm:text-sm"
              />
            </span>
          </label>
        )}
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          className="col-span-2 flex min-h-11 items-center gap-2 rounded-lg border bg-card px-3 py-2 text-left text-xs font-medium lg:hidden"
          onClick={() => setExpanded(value => !value)}
        >
          <SlidersHorizontal className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 break-words">{scope}</span>
          <ChevronDown className={expanded ? "size-4 rotate-180 transition-transform" : "size-4 transition-transform"} />
        </button>
        <div id={id} className={expanded ? "payment-fields col-span-2 grid min-w-0 grid-cols-2 gap-3 lg:contents" : "hidden lg:contents"}>
          {children}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <p className="flex min-w-0 items-start gap-2 text-sm text-muted-foreground">
          <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">{description}</span>
        </p>
        <Button type="button" variant="ghost" className="-mr-1 h-11 shrink-0 px-2 aria-disabled:opacity-50" aria-label="Reset filters" aria-disabled={!canReset} onClick={() => { if (canReset) onReset(); }}>
          Reset<span className="hidden sm:inline"> filters</span>
        </Button>
      </div>
    </section>
  );
}
