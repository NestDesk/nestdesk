"use client";

import * as React from "react";
import * as Primitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogPortal = Primitive.Portal;
export const DialogClose = Primitive.Close;

export function DialogOverlay({ className, ...props }: React.ComponentProps<typeof Primitive.Overlay>) {
  return <Primitive.Overlay className={cn("nd-scrim fixed inset-0 z-[80]", className)} {...props} />;
}

// Controlled dialogs are frequently launched outside DialogTrigger (e.g. from a row menu).
export function useReturnFocus() {
  const previous = React.useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus() {
      if (document.activeElement instanceof HTMLElement) previous.current = document.activeElement;
    },
    onCloseAutoFocus(event: Event) {
      if (previous.current?.isConnected && previous.current !== document.body) {
        event.preventDefault();
        previous.current.focus({ preventScroll: true });
      }
    },
  };
}

export const DialogContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof Primitive.Content>
>(({ className, children, ...props }, ref) => {
  const focus = useReturnFocus();
  const hasDescription = React.Children.toArray(children).some(
    (child) =>
      React.isValidElement<{ children?: React.ReactNode }>(child) &&
      child.type === DialogHeader &&
      React.Children.toArray(child.props.children).some(
        (item) => React.isValidElement(item) && item.type === DialogDescription,
      ),
  );
  return (
    <DialogPortal>
      <DialogOverlay />
      <Primitive.Content
        ref={ref}
        {...focus}
        {...(!hasDescription && { "aria-describedby": undefined })}
        className={cn(
          "nd-dialog fixed z-[81] grid w-full max-w-lg gap-4 overflow-y-auto overscroll-contain border bg-card p-5 text-card-foreground shadow-lift sm:rounded-2xl sm:p-6",
          className,
        )}
        {...props}
      >
        {children}
        <DialogClose
          aria-label="Close"
          className="absolute right-2 top-2 z-20 grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-[18px]" />
        </DialogClose>
      </Primitive.Content>
    </DialogPortal>
  );
});
DialogContent.displayName = "DialogContent";

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex min-w-0 flex-col gap-1.5 pr-9", className)} {...props} />;
}
export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)}
      {...props}
    />
  );
}
export function DialogTitle({ className, ...props }: React.ComponentProps<typeof Primitive.Title>) {
  return (
    <Primitive.Title
      className={cn("text-xl font-semibold leading-tight tracking-tight", className)}
      {...props}
    />
  );
}
export function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof Primitive.Description>) {
  return (
    <Primitive.Description
      className={cn("text-sm leading-relaxed text-muted-foreground", className)}
      {...props}
    />
  );
}
