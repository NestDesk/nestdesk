"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "../../lib/utils";

type SheetContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const SheetContext = React.createContext<SheetContextValue | null>(null);

function Sheet({
  open,
  onOpenChange,
  children,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isControlled = open !== undefined;
  const currentOpen = isControlled ? open : internalOpen;

  const setOpen = React.useCallback(
    (nextOpen: boolean) => {
      if (!isControlled) {
        setInternalOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [isControlled, onOpenChange],
  );

  return (
    <SheetContext.Provider value={{ open: currentOpen, setOpen }}>
      {children}
    </SheetContext.Provider>
  );
}

const SheetTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }
>(({ asChild, children, onClick, ...props }, ref) => {
  const context = React.useContext(SheetContext);

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<{
      onClick?: (event: React.MouseEvent<HTMLElement>) => void;
      className?: string;
    }>;

    return React.cloneElement(child, {
      ...props,
      onClick: (event: React.MouseEvent<HTMLElement>) => {
        onClick?.(event as React.MouseEvent<HTMLButtonElement>);
        if (!event.defaultPrevented) {
          context?.setOpen(true);
        }
        child.props.onClick?.(event);
      },
    });
  }

  return (
    <button
      ref={ref}
      type="button"
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          context?.setOpen(true);
        }
      }}
    >
      {children}
    </button>
  );
});
SheetTrigger.displayName = "SheetTrigger";

const SheetClose = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }
>(({ asChild, children, onClick, ...props }, ref) => {
  const context = React.useContext(SheetContext);

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<{
      onClick?: (event: React.MouseEvent<HTMLElement>) => void;
      className?: string;
    }>;

    return React.cloneElement(child, {
      ...props,
      onClick: (event: React.MouseEvent<HTMLElement>) => {
        onClick?.(event as React.MouseEvent<HTMLButtonElement>);
        if (!event.defaultPrevented) {
          context?.setOpen(false);
        }
        child.props.onClick?.(event);
      },
    });
  }

  return (
    <button
      ref={ref}
      type="button"
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          context?.setOpen(false);
        }
      }}
    >
      {children}
    </button>
  );
});
SheetClose.displayName = "SheetClose";

const SheetTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h2 ref={ref} className={cn("sr-only", className)} {...props} />
));
SheetTitle.displayName = "SheetTitle";

const SheetDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn("sr-only", className)} {...props} />
));
SheetDescription.displayName = "SheetDescription";

const SheetContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    side?: "left" | "right";
    sheetTitle?: string;
    sheetDescription?: string;
    onCloseAutoFocus?: (event: Event) => void;
  }
>(
  (
    {
      className,
      children,
      side = "right",
      sheetTitle,
      sheetDescription,
      onCloseAutoFocus,
      ...props
    },
    ref,
  ) => {
    const context = React.useContext(SheetContext);

    React.useEffect(() => {
      if (!context?.open || typeof document === "undefined") {
        return;
      }

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          context.setOpen(false);
        }
      };

      document.addEventListener("keydown", handleKeyDown);
      return () => document.removeEventListener("keydown", handleKeyDown);
    }, [context]);

    if (!context?.open || typeof document === "undefined") {
      return null;
    }

    return createPortal(
      <div className="pointer-events-none fixed inset-0 z-50 flex">
        <div
          className="pointer-events-auto fixed inset-0 bg-black/40"
          onClick={() => context.setOpen(false)}
        />

        <div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-labelledby={sheetTitle ? "sheet-title" : undefined}
          aria-describedby={sheetDescription ? "sheet-description" : undefined}
          className={cn(
            "pointer-events-auto fixed inset-y-0 z-50 flex w-80 flex-col border bg-background shadow-2xl transition-transform duration-200",
            side === "left" ? "left-0" : "right-0",
            className,
          )}
          onClick={(event) => event.stopPropagation()}
          {...props}
        >
          {sheetTitle ? <h2 id="sheet-title" className="sr-only">{sheetTitle}</h2> : null}
          {sheetDescription ? (
            <p id="sheet-description" className="sr-only">
              {sheetDescription}
            </p>
          ) : null}
          {children}
        </div>
      </div>,
      document.body,
    );
  },
);
SheetContent.displayName = "SheetContent";

export { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger };
