import { useState, type FormEvent } from "react";
import { Button } from "../ui/button";
import { paymentInputClass } from "./PaymentsFilters";

export type PaymentDateRange = { from: string; to: string };

export function PaymentCustomDates({ range, onApply }: {
  range: PaymentDateRange;
  onApply: (range: PaymentDateRange) => void;
}) {
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (from && to && from <= to) onApply({ from, to });
  }

  return (
    <form onSubmit={apply} className="col-span-2 grid min-w-0 grid-cols-2 gap-3 lg:col-span-12 lg:grid-cols-[minmax(0,12rem)_minmax(0,12rem)_auto] lg:justify-start">
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">
        From date
        <input type="date" required max={to || undefined} className={paymentInputClass} value={from} onChange={(event) => setFrom(event.target.value)} />
      </label>
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">
        To date
        <input type="date" required min={from || undefined} className={paymentInputClass} value={to} onChange={(event) => setTo(event.target.value)} />
      </label>
      <Button type="submit" variant="outline" className="col-span-2 h-11 justify-self-start lg:col-span-1 lg:self-end">
        Apply dates
      </Button>
    </form>
  );
}
