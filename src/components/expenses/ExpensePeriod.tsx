import { useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { formatDateInIndia, getMonthRange, toIndianDateString } from "../../lib/date";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Input } from "../ui/input";
import { Button } from "../ui/button";

export type ExpenseRange = { from: string; to: string };

export function periodLabel({ from, to }: ExpenseRange) {
  if (!from || !to) return "All dates";
  if (from === to) return formatDateInIndia(from);
  if (from.endsWith("-01") && getMonthRange(0, from.slice(0, 7)).to === to) {
    return formatDateInIndia(from, { month: "long", year: "numeric" });
  }
  const first = from.slice(0, 4) === to.slice(0, 4)
    ? formatDateInIndia(from, { day: "numeric", month: "short" })
    : formatDateInIndia(from);
  return first + " – " + formatDateInIndia(to);
}

export function ExpensePeriod({ range, onChange }: {
  range: ExpenseRange;
  onChange: (range: ExpenseRange) => void;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(range.from);
  const today = toIndianDateString();
  const presets = [
    { label: "This month", ...getMonthRange() },
    { label: "Last month", ...getMonthRange(-1) },
    { label: "Today", from: today, to: today },
    { label: "All dates", from: "", to: "" },
  ];

  function apply(dates: ExpenseRange) {
    onChange(dates);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={(next) => {
      if (next) setFrom(range.from || getMonthRange().from);
      setOpen(next);
    }}>
      <PopoverTrigger className="expense-period" aria-label={"Expense dates: " + periodLabel(range)}>
        <CalendarDays aria-hidden="true" />
        {periodLabel(range)}
        <ChevronDown aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent aria-label="Expense dates" className="w-80 space-y-3">
        <div className="grid grid-cols-2 gap-1.5">
          {presets.map(({ label, from, to }) => (
            <Button key={label} size="sm" variant="outline" type="button"
              className="aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary"
              aria-pressed={range.from === from && range.to === to}
              onClick={() => apply({ from, to })}>{label}</Button>
          ))}
        </div>
        <form className="grid gap-3 border-t pt-3 text-xs font-medium" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const to = String(data.get("to"));
          if (from <= to) apply({ from, to });
        }}>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid min-w-0 gap-1">From
              <Input name="from" type="date" required value={from} className="px-1.5"
                onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="grid min-w-0 gap-1">To
              <Input name="to" type="date" required min={from} defaultValue={range.to || getMonthRange().to} className="px-1.5" />
            </label>
          </div>
          <Button type="submit" size="sm">Apply dates</Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
