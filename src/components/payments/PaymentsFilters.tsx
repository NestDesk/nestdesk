import type { ReactNode, SelectHTMLAttributes } from "react";

export const paymentInputClass = "min-h-11 min-w-0 w-full rounded-lg border border-input bg-card px-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:px-3 sm:text-sm";

export function PaymentSelect({
  label,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 content-start gap-1 text-[13px] font-medium">
      <span>{label}</span>
      <select {...props} className={paymentInputClass}>{children}</select>
    </label>
  );
}
