import type { ReactNode } from "react";
import {
  AlertCircle, ArrowDownRight, ArrowUpRight, BedDouble, ChartNoAxesCombined, CircleDollarSign,
  Clock3, LayoutGrid, ReceiptText, Scale, Users, Wrench, type LucideIcon,
} from "lucide-react";
import { formatExpenseAmount, getExpenseCategoryLabel } from "../../lib/expenses";
import type { Section } from "../../lib/reports/ReportFiltersContext";
import type { Capacity } from "../../lib/reports/residents";
import { getStatusLabel } from "../../lib/status-theme";
import { Button } from "../ui/button";

export const sections: Record<Section, { label: string; title: string; icon: LucideIcon }> = {
  overview: { label: "Overview", title: "Portfolio overview", icon: LayoutGrid },
  "balance-sheet": { label: "Balance Sheet", title: "Balance Sheet", icon: Scale },
  financial: { label: "Rent payments", title: "Rent payments", icon: ChartNoAxesCombined },
  expenses: { label: "Expenses", title: "Expense breakdown", icon: ReceiptText },
  occupancy: { label: "Occupancy", title: "Rooms & bed occupancy", icon: BedDouble },
  tenants: { label: "Tenants", title: "Tenant movement", icon: Users },
  defaulters: { label: "Rent dues", title: "Outstanding rent", icon: Clock3 },
  maintenance: { label: "Maintenance", title: "Maintenance requests", icon: Wrench },
};

export const money = formatExpenseAmount;
export const count = (value: number) => value.toLocaleString("en-IN");
export const quantity = (value: number, unit: string) =>
  `${count(value)} ${value === 1 ? unit : unit === "property" ? "properties" : unit + "s"}`;
export const percent = (part: number, total: number) => total ? Math.round(part / total * 1000) / 10 : 0;
export const occupancy = (row: Capacity) => row.totalBeds ? `${percent(row.occupiedBeds, row.totalBeds)}%` : "—";

export function label(value: string) {
  const custom = getStatusLabel(value, {
    occupied_full: "Full", occupied_partial: "Partly occupied", vacant: "Vacant", maintenance: "Maintenance",
    in_progress: "In progress", move_in: "Move-in", move_out: "Move-out", upi: "UPI", unknown: "Unspecified",
    occupied: "With occupants", available: "With available beds", blocked: "With blocked beds",
    unresolved: "Open or in progress", finished: "All completed", older: "Over 30 days", unpaid: "Pending & disputed",
  });
  return custom.includes("days") ? custom : custom.charAt(0).toUpperCase() + custom.slice(1);
}

export function groupLabel(section: Section, value: string) {
  return section === "expenses" ? getExpenseCategoryLabel(value) : label(value);
}

export function ReportError({ message, retry, reset }: { message: string; retry?: () => void; reset?: () => void }) {
  return (
    <div role="alert" className="report-panel grid justify-items-center gap-3 px-4 py-12 text-center text-sm">
      <AlertCircle className="size-6 text-warning" />
      <p>{message}</p>
      <div className="flex gap-2">
        {reset && <Button size="sm" variant="outline" onClick={reset}>Reset filters</Button>}
        {retry && <Button size="sm" onClick={retry}>Try again</Button>}
      </div>
    </div>
  );
}

export function EmptyChart({ children, icon: Icon = ChartNoAxesCombined }: { children: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex min-h-44 flex-1 flex-col items-center justify-center gap-2 px-4 text-center text-[13px] text-muted-foreground">
      <Icon className="size-7 text-muted-foreground/60" aria-hidden="true" />
      {children}
    </div>
  );
}

export function PanelTitle({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="report-panel-title">
      <div>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export type MetricProps = {
  title: string;
  value: string | number;
  icon?: LucideIcon;
  color?: "teal" | "orange" | "blue" | "violet" | "rose";
  detail: ReactNode;
  onClick?: () => void;
  negative?: boolean;
};

export function Metrics({ items }: { items: MetricProps[] }) {
  return (
    <div className="report-stats">
      {items.map(({ title, value, icon: Icon = CircleDollarSign, color = "teal", detail, onClick, negative }) => {
        const Tag = onClick ? "button" : "div";
        return (
          <Tag className="report-stat report-panel" key={title} onClick={onClick}>
            <span className="report-stat-label">
              <span className="report-symbol" data-color={color}><Icon aria-hidden="true" /></span>
              {title}
              {onClick && <ArrowUpRight className="ml-auto size-4 shrink-0 opacity-55" aria-hidden="true" />}
            </span>
            <strong className={negative ? "text-destructive" : undefined}>{value}</strong>
            <span className="report-stat-note">{detail}</span>
          </Tag>
        );
      })}
    </div>
  );
}

export function Change({ value, before, expense }: { value: number; before: number; expense?: boolean }) {
  const delta = Math.round((value - before) * 100) / 100;
  if (!delta) return <span>No change from prior period</span>;
  const up = delta > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  const amount = before > 0 ? `${percent(Math.abs(delta), before)}%` : money(Math.abs(delta));
  return (
    <>
      <span className="report-change" data-positive={expense ? !up : up}>
        <Icon aria-hidden="true" /><span className="sr-only">{up ? "Up" : "Down"}</span>{amount}
      </span>
      <span>vs {money(before)}</span>
    </>
  );
}
