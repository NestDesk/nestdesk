import { AlertTriangle } from "lucide-react";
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
    <div className={cn(VARIANT_CLASS[variant], className)}>
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
