"use client";

import * as React from "react";
import * as Primitive from "@radix-ui/react-dialog";
import { cn } from "../../lib/utils";
import { DialogOverlay, useReturnFocus } from "./dialog";

export const Sheet = Primitive.Root;
export const SheetTrigger = Primitive.Trigger;
export const SheetClose = Primitive.Close;
export const SheetTitle = Primitive.Title;
export const SheetDescription = Primitive.Description;

type ContentProps = React.ComponentPropsWithoutRef<typeof Primitive.Content> & {
  side?: "left" | "right";
  sheetTitle?: string;
  sheetDescription?: string;
};

export const SheetContent = React.forwardRef<HTMLDivElement, ContentProps>(
  ({ className, children, side = "right", sheetTitle, sheetDescription, ...props }, ref) => {
    const focus = useReturnFocus();
    const start = React.useRef(0);
    const cancelled = React.useRef(false);

    return (
      <Primitive.Portal>
        <DialogOverlay />
        <Primitive.Content
          ref={ref}
          data-side={side}
          className={cn(
            "nd-sheet fixed z-[81] flex flex-col overflow-hidden bg-card shadow-lift",
            className,
          )}
          {...focus}
          {...(!sheetDescription && { "aria-describedby": undefined })}
          {...props}
        >
          {sheetTitle && <SheetTitle className="sr-only">{sheetTitle}</SheetTitle>}
          {sheetDescription && (
            <SheetDescription className="sr-only">{sheetDescription}</SheetDescription>
          )}
          <SheetClose
            onClick={(event) => {
              if (cancelled.current && event.detail !== 0) event.preventDefault();
            }}
            aria-label="Close navigation"
            className="grid h-7 w-full shrink-0 touch-none place-items-center lg:hidden"
            onPointerDown={(event) => {
              cancelled.current = false;
              start.current = event.clientY;
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const panel = event.currentTarget.parentElement!;
              panel.style.transition = "none";
              panel.style.translate = "0 " + Math.max(0, event.clientY - start.current) + "px";
            }}
            onPointerCancel={(event) => {
              const panel = event.currentTarget.parentElement!;
              panel.style.transition = "";
              panel.style.translate = "";
            }}
            onPointerUp={(event) => {
              const panel = event.currentTarget.parentElement!;
              const delta = event.clientY - start.current;
              panel.style.transition = "";
              panel.style.translate = "";
              cancelled.current = Math.abs(delta) > 5 && delta <= 68;
            }}
          >
            <span className="h-1 w-10 rounded-full bg-current opacity-40" />
          </SheetClose>
          {children}
        </Primitive.Content>
      </Primitive.Portal>
    );
  },
);
SheetContent.displayName = "SheetContent";
