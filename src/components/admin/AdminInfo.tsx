"use client";

import { Info, X } from "lucide-react";
import { useRef, useState } from "react";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
import { cn } from "../../lib/utils";

/** Hover or focus for a quick hint. Tap or click to pin it until dismissed.
 * Keep this a sibling of links, labels and buttons, not a nested control. */
export function AdminInfo({ label, text, className }: { label: string; text: string; className?: string }) {
  const [pinned, setPinned] = useState(false);
  const [hint, setHint] = useState(false);
  const returningFocus = useRef(false);
  return (
    <TooltipProvider delayDuration={250}>
      <Popover
        open={pinned}
        onOpenChange={(open) => {
          setHint(false);
          setPinned(open);
        }}
      >
        <Tooltip open={!pinned && hint} onOpenChange={(open) => setHint(open && !returningFocus.current)}>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={`About ${label}`}
                onClick={(event) => event.stopPropagation()}
                className={cn(
                  "relative z-10 inline-flex size-6 shrink-0 cursor-help items-center justify-center rounded-full align-middle text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(pointer:coarse)]:size-8",
                  className,
                )}
              >
                <Info className="size-3.5" aria-hidden="true" />
              </button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            className="max-w-[min(19rem,85vw)] text-left text-xs font-normal normal-case leading-relaxed tracking-normal"
          >
            {text}
          </TooltipContent>
        </Tooltip>
        <PopoverContent
          align="center"
          side="top"
          aria-label={label}
          onCloseAutoFocus={() => {
            // Restore keyboard focus without instantly opening the tooltip again.
            returningFocus.current = true;
            requestAnimationFrame(() => {
              returningFocus.current = false;
            });
          }}
          className="z-[130] w-72 max-w-[90vw] text-left normal-case tracking-normal"
        >
          <div className="mb-1 flex items-center justify-between gap-3">
            <strong className="text-sm font-semibold">{label}</strong>
            <PopoverClose
              aria-label="Close explanation"
              className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-muted"
            >
              <X className="size-4" />
            </PopoverClose>
          </div>
          <p className="text-[13px] font-normal leading-relaxed text-muted-foreground">{text}</p>
        </PopoverContent>
      </Popover>
    </TooltipProvider>
  );
}
