"use client";

import * as React from "react";
import { Popover, PopoverTrigger, PopoverContent } from "./popover";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "../../lib/utils";

interface DatePickerProps {
  id?: string;
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
}

const WEEK_DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseIsoDate(value?: string) {
  if (!value) return undefined;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : undefined;
}

function formatIsoDate(value?: string) {
  const date = parseIsoDate(value);
  return date ? format(date, "dd-MMM-yyyy").toUpperCase() : "";
}

export const DatePicker: React.FC<DatePickerProps> = ({
  id,
  value,
  onChange,
  placeholder = "Select date",
  min,
  max,
  disabled,
  className = "",
  buttonClassName = "",
}) => {
  const selectedDate = React.useMemo(() => parseIsoDate(value), [value]);
  const formattedValue = React.useMemo(() => formatIsoDate(value), [value]);
  const [open, setOpen] = React.useState(false);
  const [calendarMonth, setCalendarMonth] = React.useState<Date>(() => selectedDate ?? new Date());
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const popoverRef = React.useRef<HTMLDivElement>(null);

  const minDate = React.useMemo(() => parseIsoDate(min), [min]);
  const maxDate = React.useMemo(() => parseIsoDate(max), [max]);

  const monthStart = React.useMemo(() => startOfMonth(calendarMonth), [calendarMonth]);
  const calendarDays = React.useMemo(() => {
    const start = startOfWeek(monthStart);
    const end = endOfWeek(endOfMonth(monthStart));
    const days: Date[] = [];
    let current = start;
    while (current <= end) {
      days.push(current);
      current = addDays(current, 1);
    }
    return days;
  }, [monthStart]);

  React.useEffect(() => {
    if (selectedDate) {
      setCalendarMonth(selectedDate);
    }
  }, [selectedDate]);

  const isDisabledDay = React.useCallback(
    (day: Date) => Boolean((minDate && isBefore(day, minDate)) || (maxDate && isAfter(day, maxDate))),
    [minDate, maxDate],
  );

  const handleSelect = (day: Date) => {
    if (disabled || isDisabledDay(day)) return;
    onChange(format(day, "yyyy-MM-dd"));
    setOpen(false);
  };

  const moveMonth = (delta: number) => {
    setCalendarMonth((current) => addMonths(current, delta));
  };

  return (
    <div ref={wrapperRef} className={cn("relative", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            id={id}
            disabled={disabled}
            aria-expanded={open}
            aria-haspopup="dialog"

            className={cn(
              "h-11 w-full rounded-lg border border-input bg-card pl-3 pr-10 text-left text-sm font-medium text-foreground",
              "flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              buttonClassName,
              disabled && "opacity-50 cursor-not-allowed pointer-events-none",
              open && "border-primary ring-1 ring-primary/30 shadow-sm",
            )}
          >
            <CalendarIcon className="h-4 w-4 text-muted-foreground" />
            <span className="flex-1 min-w-0 truncate leading-5">
              {formattedValue ? (
                <span className="text-foreground">{formattedValue}</span>
              ) : (
                <span className="text-muted-foreground">{placeholder}</span>
              )}
            </span>
          </button>
        </PopoverTrigger>
        {formattedValue && (
          <button
            type="button"
            aria-label="Clear date"
            disabled={disabled}
            className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted"
            onClick={() => onChange("")}
          >
            <X className="size-4" />
          </button>
        )}
        <PopoverContent
          align="start"
          aria-label="Choose date"
          className="w-80 p-0"
          container={wrapperRef.current?.closest("dialog")}
        >
          <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => moveMonth(-1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-input bg-background text-muted-foreground transition hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-sm font-semibold text-foreground">
              {format(calendarMonth, "MMMM yyyy")}
            </div>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => moveMonth(1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-input bg-background text-muted-foreground transition hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 px-3 pb-2 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {WEEK_DAYS.map((day) => (
              <div key={day} className="flex h-7 items-center justify-center text-center font-semibold">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1 px-2 pb-3">
            {calendarDays.map((day) => {
              const isToday = isSameDay(day, new Date());
              const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
              const disabledDay = disabled || isDisabledDay(day);
              const outside = !isSameMonth(day, monthStart);

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  aria-label={format(day, "MMMM d, yyyy")}
                  aria-pressed={isSelected}
                  aria-current={isToday ? "date" : undefined}
                  onClick={() => handleSelect(day)}
                  disabled={disabledDay}
                  className={cn(
                    "mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                    outside && "text-muted-foreground",
                    disabledDay && "text-muted-foreground/30 cursor-not-allowed",
                    isSelected && "bg-primary text-primary-foreground shadow-sm",
                    !isSelected && !disabledDay && "hover:bg-muted",
                    isToday && !isSelected && "border border-primary/50 text-primary",
                  )}
                >
                  {format(day, "d")}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};
