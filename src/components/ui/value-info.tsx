"use client";

import type { ReactNode } from "react";
import { Info, X } from "lucide-react";
import { cn } from "../../lib/utils";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "./popover";

type ValueInfoProps = {
  label: string;
  detail: ReactNode;
  children: ReactNode;
  className?: string;
};

/** Make the value itself the touch target. Unlike hover tips this stays open until dismissed. */
export function ValueInfo({ label, detail, children, className }: ValueInfoProps) {
  return (
    <Popover>
      <PopoverTrigger type="button" className={cn("value-info", className)}>
        <span className="sr-only">{label}: </span>
        <span className="min-w-0 break-words">{children}</span>
        <Info aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="center" side="top" aria-label={label} className="value-info-panel w-72">
        <div className="flex items-center justify-between gap-3">
          <strong className="text-sm font-semibold">{label}</strong>
          <PopoverClose
            className="-mr-1.5 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
            aria-label="Close explanation"
          >
            <X className="size-4" />
          </PopoverClose>
        </div>
        <div className="text-[13px] leading-relaxed text-muted-foreground">{detail}</div>
      </PopoverContent>
    </Popover>
  );
}
