"use client";

import * as Primitive from "@radix-ui/react-tooltip";
import type { ComponentProps } from "react";
import { cn } from "../../lib/utils";

export const TooltipProvider = Primitive.Provider;
export const Tooltip = Primitive.Root;
export const TooltipTrigger = Primitive.Trigger;

export function TooltipContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        sideOffset={6}
        collisionPadding={10}
        className={cn("nd-flyout z-[120] max-w-xs rounded-lg bg-foreground px-3 py-2 text-xs text-background shadow-lift", className)}
        {...props}
      />
    </Primitive.Portal>
  );
}
