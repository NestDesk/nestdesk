"use client";

import "../../app/(dashboard)/expenses/expenses.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, Building2, Download, Plus, Receipt, Repeat, RotateCcw, Tags } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { DirectorySelect, DirectoryToolbar } from "../ui/DirectoryToolbar";
import { ListPagination } from "../ui/list-pagination";
import { ExpenseDialog } from "./ExpenseDialog";
import type { ExpenseProperty } from "./ExpenseForm";
import {
  ExpenseLedger, ExpenseMetrics, ExpenseSkeleton, expenseSorts, recurringSorts, type StatusFilter,
} from "./ExpenseLedger";
import { ExpensePeriod, type ExpenseRange } from "./ExpensePeriod";
import { ExpensesTabs, expenseViews, type ExpenseView } from "./ExpensesTabs";
import { exportExpenses } from "./expense-export";
import { getMonthRange } from "../../lib/date";
import {
  accumulateExpenses, emptyExpenseTotals, expenseGroups, getExpenseCategoryLabel,
  type ExpenseCategory, type ExpenseDay, type ExpenseRow, type ExpenseTotals,
} from "../../lib/expenses";
import ExpenseReport from "../../app/(dashboard)/expenses/ExpenseReport";

const PAGE_SIZE = 30;

type ExpenseResponse = {
  hostels: ExpenseProperty[];
  total?: number;
  expenses?: ExpenseRow[];
  metrics?: ExpenseTotals;
  totals?: ExpenseDay[];
};

export function ExpenseWorkspace({ messProperty }: { messProperty?: ExpenseProperty }) {
  const header = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<ExpenseView>("expenses");
  const [range, setRange] = useState<ExpenseRange>(() => getMonthRange());
  const [propertyFilter, setProperty] = useState("all");
  const property = messProperty?.id ?? propertyFilter;
  const group = messProperty ? "mess" : "property";
  const categories = expenseGroups[group];
  const [category, setCategory] = useState<"all" | ExpenseCategory>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [sortIndex, setSortIndex] = useState("0");
  const [page, setPage] = useState(1);
  const [revision, refresh] = useState(0);
  const [result, setResult] = useState<{ key: string; scope: string; data?: ExpenseResponse }>();
  const [allProperties, setProperties] = useState<ExpenseProperty[]>();
  const properties = messProperty ? [messProperty] : allProperties;
  const [dialog, setDialog] = useState<{ row?: ExpenseRow }>();
  const [exporting, setExporting] = useState(false);

  const summary = tab === "summary";
  const recurring = tab === "recurring";
  const sorts = recurring ? recurringSorts : expenseSorts;
  const sort = sorts[Number(sortIndex)];
  const month = getMonthRange();
  const differentRange = !recurring && (range.from !== month.from || range.to !== month.to);
  const changedSettings = [propertyFilter !== "all", category !== "all", !summary && sortIndex !== "0"].filter(Boolean).length;
  const filtered = changedSettings > 0 || Boolean(search) || (!recurring && status !== "all") || differentRange;
  const noProperties = properties?.length === 0;

  const params = new URLSearchParams({ view: summary ? "summary" : "page" });
  if (property !== "all") params.set("hostel_id", property);
  if (messProperty) params.set("category_group", "mess");
  if (category !== "all") params.set("category", category);
  if (recurring) params.set("recurring", "1");
  else if (range.from && range.to) {
    params.set("start_date", range.from);
    params.set("end_date", range.to);
  }
  if (search.trim()) params.set("q", search.trim());
  const scope = params.toString() + ":" + revision;
  if (!summary) {
    if (!recurring) {
      params.set("metrics", "1");
      if (status !== "all") params.set("status", status);
    }
    params.set("sort", JSON.stringify([{ id: sort.id, desc: sort.desc }]));
    params.set("offset", String((page - 1) * PAGE_SIZE));
    params.set("limit", String(PAGE_SIZE));
  }
  const query = params.toString();
  const key = query + ":" + revision;
  const loading = result?.key !== key;
  const data = loading ? undefined : result?.data;
  const failed = !loading && !data;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const response = await fetch("/api/expenses?" + query, { cache: "no-store", signal });
        if (!response.ok) throw new Error();
        const data: ExpenseResponse = await response.json();
        if (signal.aborted) return;
        setProperties(data.hostels);
        const lastPage = Math.max(1, Math.ceil((data.total ?? 0) / PAGE_SIZE));
        if (page > lastPage) setPage(lastPage);
        else setResult({ key, scope, data });
      } catch {
        if (!signal.aborted) setResult({ key, scope });
      }
    }
    const timer = setTimeout(load, search.trim() ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, page, query, scope, search]);

  // Keep status controls stable while paging, sorting or switching status.
  const scopeData = result?.scope === scope ? result.data : undefined;
  const metrics = useMemo(() => scopeData?.totals
    ? accumulateExpenses(emptyExpenseTotals(), scopeData.totals)
    : scopeData?.metrics, [scopeData]);
  const reportRows = useMemo(() => data?.totals?.filter((row) => status === "all" || row.status === status) ?? [], [data, status]);
  const total = summary ? metrics?.[status].count ?? 0 : data?.total ?? 0;
  const start = (page - 1) * PAGE_SIZE + 1;
  const count = !summary && total > PAGE_SIZE ? `${start}–${Math.min(page * PAGE_SIZE, total)} of ${total}` : total;

  function returnToTop() {
    header.current?.parentElement?.scrollIntoView({ block: "start", behavior: "instant" });
    header.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus({ preventScroll: true });
  }

  function changeTab(next: ExpenseView) {
    if (next === tab) return;
    setTab(next);
    requestAnimationFrame(returnToTop);
    setPage(1);
    setSortIndex("0");
    setSearch("");
    if (next === "recurring") setStatus("all");
  }

  function reset() {
    setProperty("all");
    setCategory("all");
    setSearch("");
    setStatus("all");
    setSortIndex("0");
    setPage(1);
    if (!recurring) setRange(getMonthRange());
  }

  async function download() {
    setExporting(true);
    try {
      await exportExpenses(query);
    } catch {
      toast.error("Could not export expenses. Try again.");
    } finally {
      setExporting(false);
    }
  }

  const filters = (
    <>
      {!messProperty && (
        <DirectorySelect label="Property" icon={Building2} value={property} onChange={(value) => { setProperty(value); setPage(1); }}>
          <option value="all">All properties</option>
          {properties?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </DirectorySelect>
      )}
      <DirectorySelect label="Category" icon={Tags} value={category} onChange={(value: typeof category) => { setCategory(value); setPage(1); }}>
        <option value="all">{messProperty ? "All mess expenses" : "All categories"}</option>
        {categories.current.map((item) => (
          <option key={item} value={item}>{getExpenseCategoryLabel(item)}</option>
        ))}
        <optgroup label="Previous categories">
          {categories.legacy.map((item) => <option key={item} value={item}>{getExpenseCategoryLabel(item)}</option>)}
        </optgroup>
      </DirectorySelect>
    </>
  );

  return (
    <div className="expenses-workspace" data-mess={Boolean(messProperty) || undefined}>
      {!messProperty && <h1 className="sr-only">Expenses</h1>}
      <header ref={header} className="expense-header">
        <ExpensesTabs activeTab={tab} onTabChange={changeTab} embedded={Boolean(messProperty)} />
        <div className="expense-controls">
          {recurring ? <span className="text-xs font-medium text-muted-foreground">All schedules</span> : (
            <ExpensePeriod range={range} onChange={(dates) => { setRange(dates); setPage(1); }} />
          )}
          {noProperties ? (
            <Button asChild size="sm"><Link href="/hostels/new"><Plus aria-hidden="true" />Add property</Link></Button>
          ) : (
            <Button size="sm" disabled={!properties} onClick={() => setDialog({})}>
              <Plus aria-hidden="true" />Add expense
            </Button>
          )}
        </div>
      </header>

      {expenseViews.filter(({ id }) => id !== tab).map(({ id }) => (
        <div key={id} role="tabpanel" hidden id={"expense-view-" + id + "-panel"} aria-labelledby={"expense-view-" + id + "-tab"} />
      ))}
      <section role="tabpanel" id={"expense-view-" + tab + "-panel"} aria-labelledby={"expense-view-" + tab + "-tab"}>
        {noProperties ? (
          <div className="expense-empty">
            <Building2 aria-hidden="true" />
            <h2>Add a property first</h2>
            <p>Each expense belongs to a property. Add one to start tracking costs.</p>
            <Button variant="outline" size="sm" asChild><Link href="/hostels/new">Add property</Link></Button>
          </div>
        ) : (
          <>
            {!recurring && !failed && (
              <ExpenseMetrics totals={metrics} status={status} onChange={(value) => { setStatus(value); setPage(1); }} />
            )}
            {summary ? (
              <div className="directory-toolbar">
                <div className="directory-controls expense-summary-controls">{filters}</div>
              </div>
            ) : (
              <DirectoryToolbar id="expense-search" label="Expenses" placeholder="Search expenses"
                hint="Search by title, vendor, category, bill number, property or notes."
                searchQuery={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}
                changedSettings={changedSettings}>
                {filters}
                <DirectorySelect label="Sort by" icon={ArrowUpDown} value={sortIndex}
                  onChange={(value) => { setSortIndex(value); setPage(1); }}>
                  {sorts.map(({ label }, index) => <option value={index} key={label}>{label}</option>)}
                </DirectorySelect>
              </DirectoryToolbar>
            )}
            <div className="expense-results">
              <span role="status">
                {loading ? "Loading…" : failed ? "Could not load expenses" : (
                  <>{count} {recurring ? "recurring " : status !== "all" ? status + " " : ""}{total === 1 ? "expense" : "expenses"}
                    {!messProperty && property !== "all" && " · " + properties?.find(({ id }) => id === property)?.name}
                    {category !== "all" && " · " + getExpenseCategoryLabel(category)}
                  </>
                )}
              </span>
              {filtered && <button type="button" onClick={reset} aria-label="Reset filters"><RotateCcw aria-hidden="true" />Reset</button>}
              {!summary && <button type="button" disabled={exporting || !total} onClick={download}>
                <Download aria-hidden="true" />{exporting ? "Exporting…" : "Export CSV"}
              </button>}
            </div>
            <div aria-busy={loading}>
              {loading ? <ExpenseSkeleton /> : failed ? (
                <div className="expense-empty">
                  <p>We couldn’t load your expenses. Your filters are still in place.</p>
                  <Button variant="outline" size="sm" onClick={() => refresh((v) => v + 1)}>Retry</Button>
                </div>
              ) : !total ? (
                <div className="expense-empty">
                  {recurring ? <Repeat aria-hidden="true" /> : <Receipt aria-hidden="true" />}
                  <h2>{filtered ? "No matching expenses" : recurring ? "No recurring expenses" : "No expenses this month"}</h2>
                  <p>{filtered ? "Try a different search or reset your filters." : messProperty
                    ? recurring ? "Schedule regular costs like daily milk deliveries." : "Record groceries, produce or other kitchen purchases here."
                    : recurring
                    ? "Set up a repeating expense for regular costs like salaries or internet bills."
                    : "Record a bill, salary or purchase to see it here."}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {filtered ? <Button variant="outline" size="sm" onClick={reset}>Reset filters</Button> : (
                      <Button size="sm" onClick={() => setDialog({})}><Plus aria-hidden="true" />{recurring ? "Add recurring expense" : "Add expense"}</Button>
                    )}
                    {!recurring && range.from && <Button variant="outline" size="sm" onClick={() => { setRange({ from: "", to: "" }); setPage(1); }}>Show all dates</Button>}
                  </div>
                </div>
              ) : summary ? (
                <ExpenseReport rows={reportRows} range={range} total={metrics?.[status].amount ?? 0}
                  onProperty={(id) => { if (!messProperty) setProperty(id); changeTab("expenses"); }}
                  onCategory={(id) => { setCategory(id); changeTab("expenses"); }} />
              ) : (
                <ExpenseLedger rows={data?.expenses ?? []} recurring={recurring} sort={sort} onOpen={(row) => setDialog({ row })} />
              )}
            </div>
            {!summary && <ListPagination label="Expense pages" page={page} total={total} pageSize={PAGE_SIZE}
              onPageChange={(next) => { setPage(next); returnToTop(); }} disabled={loading} />}
          </>
        )}
      </section>

      {dialog && properties && (
        <ExpenseDialog properties={properties} row={dialog.row} onClose={() => setDialog(undefined)}
          defaults={{
            category: category !== "all" && categories.current.includes(category) ? category : messProperty ? "mess_supplies" : "",
            group,
            property: property !== "all" ? property : properties.length === 1 ? properties[0].id : "",
            recurring,
          }}
          onSaved={(another, created) => {
            if (!another) setDialog(undefined);
            if (created) {
              // A successful add should not disappear behind a stale search or filter.
              setSearch("");
              setPage(1);
              if (created.hostel_id !== property) setProperty("all");
              if (created.category !== category) setCategory("all");
              if (created.status !== status) setStatus("all");
              if (recurring && !created.is_recurring) changeTab("expenses");
              const date = created.expense_date;
              if ((!recurring || !created.is_recurring) && range.from && (date < range.from || date > range.to)) {
                setRange(getMonthRange(0, date.slice(0, 7)));
              }
            }
            refresh((v) => v + 1);
          }} />
      )}
    </div>
  );
}
