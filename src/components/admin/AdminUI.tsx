import Link from "next/link";
import { ArrowUpRight, CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { AdminInfo } from "./AdminInfo";
import { cn } from "../../lib/utils";

export const panel = "min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm";
export const input =
  "min-h-10 min-w-0 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground";
export const primary =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50";

export function Heading({
  title,
  help,
  description,
  children,
}: {
  title: string;
  help: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="flex items-center gap-1">
          <h1 className="text-2xl font-semibold leading-tight sm:text-[1.75rem]">{title}</h1>
          <AdminInfo label={title} text={help} />
        </div>
        <p className="mt-1.5 text-[13px] text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function SectionTitle({
  title,
  help,
  children,
}: {
  title: string;
  help: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-5">
      <div className="flex items-center gap-1">
        <h2 className="font-semibold tracking-tight">{title}</h2>
        <AdminInfo label={title} text={help} />
      </div>
      {children}
    </div>
  );
}

export function Metric({
  label,
  help,
  value,
  detail,
  href,
  accent,
}: {
  label: string;
  help: string;
  value: ReactNode;
  detail: ReactNode;
  href?: string;
  accent?: boolean;
}) {
  return (
    <article
      className={cn(
        panel,
        "group relative flex flex-col p-3.5 tabular-nums sm:p-5",
        href && "transition-colors hover:border-primary/60 focus-within:ring-2 focus-within:ring-ring",
        accent && "border-transparent bg-primary text-primary-foreground",
      )}
    >
      <div className="flex items-center gap-0.5 text-[13px] font-medium">
        {href ? (
          <Link prefetch={false} href={href} className="after:absolute after:inset-0">
            {label}
          </Link>
        ) : (
          label
        )}
        <AdminInfo label={label} text={help} className={accent ? "text-current" : ""} />
        {href && (
          <ArrowUpRight aria-hidden="true" className="ml-auto hidden size-4 shrink-0 opacity-60 sm:block" />
        )}
      </div>
      <div className="my-2 break-words text-[clamp(1.3rem,2vw,2rem)] font-semibold leading-tight tracking-[-.04em]">
        {value ?? "—"}
      </div>
      <div className={cn("mt-auto text-xs leading-relaxed", accent ? "opacity-90" : "text-muted-foreground")}>
        {detail}
      </div>
    </article>
  );
}

export function Unavailable({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
      {children}
    </div>
  );
}

export function Pager({
  path,
  page,
  total,
  size = 25,
}: {
  path: string;
  page: number;
  total: number;
  size?: number;
}) {
  const url = (p: number) => path + (path.includes("?") ? "&" : "?") + "page=" + p;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs">
      <span className="text-muted-foreground">
        {total.toLocaleString("en-IN")} records · Page {page} of {Math.max(1, Math.ceil(total / size))}
      </span>
      <div className="flex gap-3 font-medium text-primary">
        {page > 1 && (
          <Link className="py-2" href={url(page - 1)}>
            ← Previous
          </Link>
        )}
        {total > page * size && (
          <Link className="py-2" href={url(page + 1)}>
            Next →
          </Link>
        )}
      </div>
    </div>
  );
}
