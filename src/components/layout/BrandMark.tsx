import { cn } from "../../lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 36 32"
      className={cn("size-8 shrink-0 text-foreground", className)}
    >
      <path fill="currentColor" d="M.8 29 9.1 3h6.6L7.4 29z" />
      <path fill="currentColor" d="M9.1 3h6.6l11.2 26h-6.6z" />
      <path fill="var(--logo-accent)" d="M20.3 29 28.6 3h6.6l-8.3 26z" />
    </svg>
  );
}
