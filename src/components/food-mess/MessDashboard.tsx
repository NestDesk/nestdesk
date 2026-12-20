"use client";

import {
  CalendarDays, ChevronRight, CookingPot, IndianRupee, Package, PieChart, Receipt, Utensils, WalletCards,
} from "lucide-react";
import { formatDateInIndia, getMonthRange, toIndianDateString } from "../../lib/date";
import { buildExpenseReport } from "../../lib/expense-report";
import {
  accumulateExpenses, emptyExpenseTotals, formatExpenseAmount, getExpenseCategoryLabel, type ExpenseDay,
} from "../../lib/expenses";
import { hasDishes, weekdays, type MessMenuRow } from "../../lib/food-mess";
import { costPerServing, serviceTotals, type ServiceDay } from "../../lib/mess-service";
import { isLowStock, stockDirectory, type StockItem } from "../../lib/mess-stock";
import { ProgressLine } from "../layout/OverviewMetrics";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { ValueInfo } from "../ui/value-info";
import { MealResponses } from "./MealService";
import { PantryArtwork } from "./PantryArtwork";
import { useMessResource } from "./useMessResource";

function StockOverview({ items }: { items: StockItem[] }) {
  if (!items.length) return (
    <div className="mt-2 flex items-center justify-between gap-3">
      <p className="max-w-[36ch] text-[13px] leading-relaxed text-muted-foreground">
        Add your first ingredient to track quantities and see what needs restocking.
      </p>
      <div className="w-1/3 max-w-32 shrink-0"><PantryArtwork /></div>
    </div>
  );
  const { counts, visible } = stockDirectory(items);
  const low = visible.filter(isLowStock);
  return (
    <>
      <div aria-hidden="true" className="mb-2 mt-4 flex h-1.5 gap-px overflow-hidden rounded-full">
        {counts.in > 0 && <span className="bg-brand" style={{ flex: counts.in }} />}
        {counts.low > 0 && <span className="bg-amber-500" style={{ flex: counts.low }} />}
        {counts.out > 0 && <span className="bg-destructive" style={{ flex: counts.out }} />}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium">
        <span className="text-success">{counts.in} in stock</span>
        <span className="text-warning">{counts.low} low</span>
        <span className="text-destructive">{counts.out} out of stock</span>
      </div>
      {low.length > 0 && (
        <ul className="mt-3 divide-y border-t text-[13px]">
          {low.slice(0, 3).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2 last:pb-0">
              <p className="font-medium">{item.name}</p>
              <p className="text-right text-muted-foreground">
                <span className={item.quantity ? "text-warning" : "text-destructive"}>
                  {item.quantity ? item.quantity + " " + item.unit + " left" : "Out of stock"}
                </span> · Reorder at {item.reorder_at} {item.unit}
              </p>
            </li>
          ))}
          {low.length > 3 && <li className="pt-2 text-xs text-muted-foreground">+{low.length - 3} more on the shopping list</li>}
        </ul>
      )}
    </>
  );
}

export function MessDashboard({ propertyId, row, open }: {
  propertyId: string;
  row?: MessMenuRow;
  open: (view: "Menu" | "Meals" | "Expenses" | "Stock") => void;
}) {
  const today = toIndianDateString();
  const range = { from: getMonthRange(0, today.slice(0, 7)).from, to: today };
  const params = new URLSearchParams({
    view: "summary", category_group: "mess", hostel_id: propertyId, start_date: range.from, end_date: range.to,
  });
  const expenses = useMessResource<{ totals: ExpenseDay[] }>("/api/expenses?" + params);
  const service = useMessResource<{ days: ServiceDay[] }>("/api/food-mess/service?hostel_id=" + propertyId + "&date=" + today);
  const stock = useMessResource<{ items: StockItem[] }>("/api/food-mess/stock?hostel_id=" + propertyId);
  const totals = expenses.data && accumulateExpenses(emptyExpenseTotals(), expenses.data.totals);
  const categories = expenses.data && buildExpenseReport(expenses.data.totals, range).categories;
  const counts = service.data && serviceTotals(service.data.days);
  const unitCost = totals && counts ? costPerServing(totals, counts.served) : null;
  const planned = row ? weekdays.filter((day) => hasDishes(row.menu.days[day])).length : 0;
  const failures = [expenses, service, stock].filter((result) => result.failed);

  return (
    <section className="owner-overview">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Mess dashboard</h2>
        <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
          <CalendarDays className="size-4" /> Month to date · {formatDateInIndia(today)}
        </span>
      </div>
      {failures.length > 0 && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          Some figures couldn’t be loaded.
          <Button variant="outline" size="sm" onClick={() => failures.forEach(({ reload }) => reload())}>Retry</Button>
        </div>
      )}
      <dl className="cash-flow mess-metrics">
        <div>
          <dt><WalletCards />Food expenses</dt>
          <dd>{totals ? formatExpenseAmount(totals.all.amount) : "—"}</dd>
          <dd>{totals && formatExpenseAmount(totals.paid.amount) + " paid"}</dd>
        </div>
        <div>
          <dt><Utensils />Meals served</dt>
          <dd>{counts?.served.toLocaleString("en-IN") ?? "—"}</dd>
          <dd>{counts && counts.prepared.toLocaleString("en-IN") + " prepared"}</dd>
        </div>
        <div>
          <dt><CookingPot />Unserved</dt>
          <dd>{counts?.surplus.toLocaleString("en-IN") ?? "—"}</dd>
          <dd>{counts && (counts.prepared ? (100 * counts.surplus / counts.prepared).toFixed(1) + "% of portions" : "No portions logged")}</dd>
        </div>
        <div>
          <dt><IndianRupee />Cost per meal</dt>
          <dd>
            <ValueInfo label="Cost per meal" detail="Paid and pending food expenses divided by actual servings logged this month. Disputed bills and tenant responses are excluded.">
              {unitCost === null ? "—" : formatExpenseAmount(unitCost)}
            </ValueInfo>
          </dd>
          <dd>Based on recorded servings</dd>
        </div>
      </dl>
      <div className="mess-dashboard-grid grid grid-cols-1 gap-4">
        <div className="grid content-start gap-4">
          <Card className="flex flex-wrap items-center justify-between gap-3 border-brand/30 bg-accent/50 p-4 sm:p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold tracking-tight">Weekly menu</h3>
                {row && <Badge variant={row.is_published ? "success" : "secondary"}>{row.is_published ? "Published" : "Draft"}</Badge>}
              </div>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {row ? planned + " of 7 days planned" + (row.menu.location ? " · " + row.menu.location : "")
                  : "Add dishes and serving times for your tenants."}
              </p>
            </div>
            <Button size="sm" onClick={() => open("Menu")}>{row ? "Manage menu" : "Create menu"}<ChevronRight /></Button>
          </Card>
          <MealResponses propertyId={propertyId} date={today} menu={row?.is_published ? row.menu : undefined} onOpen={() => open("Meals")} />
          <Card className="p-4 sm:p-5">
            <div className="overview-heading flex-wrap">
              <h3 className="flex items-center gap-2 font-semibold tracking-tight"><Package className="size-[17px] text-primary" />Kitchen stock</h3>
              <button className="overview-link text-[13px] font-medium text-primary" onClick={() => open("Stock")}>Manage stock <ChevronRight /></button>
            </div>
            {stock.data ? <StockOverview items={stock.data.items} /> : (
              <p role="status" className="mt-2 text-[13px] text-muted-foreground">
                {stock.failed ? "Stock unavailable." : "Loading stock…"}
              </p>
            )}
          </Card>
        </div>
        <Card className="self-start p-4 sm:p-5">
          <div className="overview-heading flex-wrap">
            <h3 className="flex items-center gap-2 font-semibold tracking-tight"><Receipt className="size-[17px] text-primary" />Food bills</h3>
            <button className="overview-link text-[13px] font-medium text-primary" onClick={() => open("Expenses")}>Expenses <ChevronRight /></button>
          </div>
          {totals && categories ? (
            <>
              <dl className="mt-4 space-y-3 text-sm">
                {(["paid", "pending", "disputed"] as const).map((status) => (
                  <div className="flex flex-wrap justify-between gap-2" key={status}>
                    <dt className="capitalize text-muted-foreground">{status} ({totals[status].count})</dt>
                    <dd className="font-medium">{formatExpenseAmount(totals[status].amount)}</dd>
                  </div>
                ))}
              </dl>
              <h4 className="mb-3 mt-5 flex items-center gap-2 border-t pt-4 text-sm font-semibold">
                <PieChart className="size-4 text-primary" /> Spending by category
              </h4>
              {!categories.length && <p className="text-[13px] text-muted-foreground">No food expenses recorded this month.</p>}
              {categories.map(({ id, total }) => (
                <div key={id} className="mt-3 space-y-1.5">
                  <div className="flex flex-wrap justify-between gap-2 text-[13px]">
                    <span>{getExpenseCategoryLabel(id)}</span>
                    <strong className="font-medium">{formatExpenseAmount(total)}</strong>
                  </div>
                  <ProgressLine value={totals.all.amount ? 100 * total / totals.all.amount : 0} />
                </div>
              ))}
            </>
          ) : <p role="status" className="mt-3 text-sm">{expenses.failed ? "Food bills unavailable." : "Loading bills…"}</p>}
        </Card>
      </div>
    </section>
  );
}
