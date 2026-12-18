import { AlertTriangle, CircleCheck } from "lucide-react";
import { cn } from "../../lib/utils";

const VARIANT_CLASS = {
  error: "alert-banner-error",
  success: "alert-banner-success",
  warning: "alert-banner-warning",
} as const;

/** Standard page-level notice banner used for auth/form errors, success and warning messages. */
export function AlertBanner({
  variant,
  children,
  className,
}: {
  variant: keyof typeof VARIANT_CLASS;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div role={variant === "error" ? "alert" : "status"} className={cn(VARIANT_CLASS[variant], className)}>
      {variant === "success" ? <CircleCheck className="size-4 shrink-0" /> : <AlertTriangle className="size-4 shrink-0" />}
      <span>{children}</span>
    </div>
  );
}
