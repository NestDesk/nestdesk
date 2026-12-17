"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "../../lib/utils";

type TooltipContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  triggerRef: React.RefObject<HTMLElement | null>;
};

const TooltipContext = React.createContext<TooltipContextValue | null>(null);

function TooltipProvider({
  children,
}: {
  children: React.ReactNode;
  delayDuration?: number;
}) {
  return <>{children}</>;
}

function Tooltip({ children }: { children: React.ReactNode }) {
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const [open, setOpen] = React.useState(false);

  return (
    <TooltipContext.Provider value={{ open, setOpen, triggerRef }}>
      {children}
    </TooltipContext.Provider>
  );
}

const TooltipTrigger = React.forwardRef<
  HTMLElement,
  React.HTMLAttributes<HTMLElement> & { asChild?: boolean }
>(({ asChild, children, onMouseEnter, onMouseLeave, onFocus, onBlur, ...props }, ref) => {
  const context = React.useContext(TooltipContext);

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<{
      ref?: React.Ref<HTMLElement>;
      onMouseEnter?: (event: React.MouseEvent<HTMLElement>) => void;
      onMouseLeave?: (event: React.MouseEvent<HTMLElement>) => void;
      onFocus?: (event: React.FocusEvent<HTMLElement>) => void;
      onBlur?: (event: React.FocusEvent<HTMLElement>) => void;
      className?: string;
    }>;

    return React.cloneElement(child, {
      ...props,
      onMouseEnter: (event: React.MouseEvent<HTMLElement>) => {
        context!.triggerRef.current = event.currentTarget as HTMLElement;
        onMouseEnter?.(event);
        context?.setOpen(true);
        child.props.onMouseEnter?.(event);
      },
      onMouseLeave: (event: React.MouseEvent<HTMLElement>) => {
        onMouseLeave?.(event);
        context?.setOpen(false);
        child.props.onMouseLeave?.(event);
      },
      onFocus: (event: React.FocusEvent<HTMLElement>) => {
        context!.triggerRef.current = event.currentTarget as HTMLElement;
        onFocus?.(event);
        context?.setOpen(true);
        child.props.onFocus?.(event);
      },
      onBlur: (event: React.FocusEvent<HTMLElement>) => {
        onBlur?.(event);
        context?.setOpen(false);
        child.props.onBlur?.(event);
      },
    });
  }

  return (
    <button
      ref={ref as React.Ref<HTMLButtonElement>}
      type="button"
      {...props}
      onMouseEnter={(event) => {
        onMouseEnter?.(event as React.MouseEvent<HTMLElement>);
        context?.setOpen(true);
      }}
      onMouseLeave={(event) => {
        onMouseLeave?.(event as React.MouseEvent<HTMLElement>);
        context?.setOpen(false);
      }}
      onFocus={(event) => {
        onFocus?.(event as React.FocusEvent<HTMLElement>);
        context?.setOpen(true);
      }}
      onBlur={(event) => {
        onBlur?.(event as React.FocusEvent<HTMLElement>);
        context?.setOpen(false);
      }}
    >
      {children}
    </button>
  );
});
TooltipTrigger.displayName = "TooltipTrigger";

const TooltipContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { side?: "top" | "right" | "bottom" | "left" }
>(({ className, children, side = "top", ...props }, ref) => {
  const context = React.useContext(TooltipContext);
  const [position, setPosition] = React.useState({ top: 0, left: 0 });

  React.useLayoutEffect(() => {
    if (!context?.open || !context.triggerRef.current) {
      return;
    }

    const rect = context.triggerRef.current.getBoundingClientRect();
    const offset = 8;

    const nextPosition = (() => {
      switch (side) {
        case "right":
          return { top: rect.top + rect.height / 2, left: rect.right + offset };
        case "bottom":
          return { top: rect.bottom + offset, left: rect.left + rect.width / 2 };
        case "left":
          return { top: rect.top + rect.height / 2, left: rect.left - offset };
        default:
          return { top: rect.top - offset, left: rect.left + rect.width / 2 };
      }
    })();

    setPosition(nextPosition);
  }, [context?.open, side]);

  if (!context?.open || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      className={cn(
        "z-[60] max-w-xs rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md",
        className,
      )}
      style={{
        position: "fixed",
        top: position.top,
        left: position.left,
        transform:
          side === "top"
            ? "translate(-50%, -100%)"
            : side === "right"
              ? "translateY(-50%)"
              : side === "bottom"
                ? "translateX(-50%)"
                : "translate(-100%, -50%)",
      }}
      {...props}
    >
      {children}
    </div>,
    document.body,
  );
});
TooltipContent.displayName = "TooltipContent";

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
