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
    <form onSubmit={apply} className="payment-dates">
      <label className="grid min-w-0 gap-1">
        From date
        <input type="date" required max={to || undefined} className={paymentInputClass} value={from} onChange={(event) => setFrom(event.target.value)} />
      </label>
      <label className="grid min-w-0 gap-1">
        To date
        <input type="date" required min={from || undefined} className={paymentInputClass} value={to} onChange={(event) => setTo(event.target.value)} />
      </label>
      <Button type="submit" variant="outline" size="sm">
        Apply dates
      </Button>
    </form>
  );
}
