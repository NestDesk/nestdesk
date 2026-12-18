"use client";

import * as Primitive from "@radix-ui/react-popover";
import { createContext, useContext, type ComponentProps } from "react";
import { cn } from "../../lib/utils";

export const Popover = Primitive.Root;
export const PopoverTrigger = Primitive.Trigger;
export const PopoverClose = Primitive.Close;
export const PopoverBoundary = createContext<HTMLElement | null>(null);

export function PopoverContent({
  className,
  align = "end",
  container,
  ...props
}: ComponentProps<typeof Primitive.Content> & { container?: HTMLElement | null }) {
  const boundary = useContext(PopoverBoundary);
  return (
    <Primitive.Portal container={container ?? boundary}>
      <Primitive.Content
        align={align}
        sideOffset={8}
        collisionBoundary={boundary ?? undefined}
        hideWhenDetached={!!boundary}
        collisionPadding={12}
        className={cn(
          "nd-flyout z-[100] min-w-60 overflow-y-auto overscroll-contain rounded-2xl border bg-popover p-3 text-popover-foreground shadow-lift",
          className,
        )}
        {...props}
      />
    </Primitive.Portal>
  );
}
