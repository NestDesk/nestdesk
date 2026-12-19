"use client";

import { useMemo, useState } from "react";
import { ArrowUp, Search, X } from "lucide-react";
import { formatDateInIndia } from "../../lib/date";
import { getExpenseCategoryLabel } from "../../lib/expenses";
import { rangeLabel } from "../../lib/reports/period";
import { addMoney, ticketState } from "../../lib/reports/portfolio";
import { useReportData, useReportFilters, type DetailSection } from "../../lib/reports/ReportFiltersContext";
import { getStatusChipClass } from "../../lib/status-theme";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import { groupLabel, label, money, quantity, ReportError } from "./ReportParts";
import { ReportTable, type Column } from "./ReportTable";

type Row = { id: string; status: string; [field: string]: string | number | null };
type Definition = {
  title: string;
  columns: Column<Row>[];
  group?: { key: string; title: string };
  statuses: string[];
  sortBy?: string;
};

function dateColumn(key: string, title: string): Column<Row> {
  return { key, title, render: (row) => row[key] ? formatDateInIndia(String(row[key])) : "—" };
}

function badge(key: string, title: string): Column<Row> {
  return { key, title, render: (row) => (
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${getStatusChipClass(String(row[key]))}`}>
      {label(String(row[key]))}
    </span>
  ), exportValue: (row) => label(String(row[key])) };
}

const property = { key: "hostel_name", title: "Property", wrap: true };
const tenant = { key: "tenant_name", title: "Tenant", wrap: true };
const room = { key: "room_number", title: "Room" };
const amount: Column<Row> = { key: "amount", title: "Amount", numeric: true, render: (row) => money(Number(row.amount)) };
const status = badge("status", "Status");
const definitions: Record<DetailSection, Definition> = {
  financial: {
    title: "Payment records", statuses: ["paid", "pending", "overdue", "disputed"], group: { key: "method", title: "methods" },
    columns: [tenant, dateColumn("paid_on", "Paid on"), amount, status, property, room,
      { key: "method", title: "Method", render: (row) => label(String(row.method)) },
      { key: "receipt_number", title: "Receipt" },
      { key: "month", title: "Rent month", render: (row) => formatDateInIndia(String(row.month), { month: "short", year: "numeric" }) },
      dateColumn("billing_start", "Billing from"), dateColumn("billing_end", "Billing to")],
  },
  expenses: {
    title: "Expense records", statuses: ["paid", "pending", "disputed", "unpaid"], group: { key: "category", title: "categories" },
    columns: [{ key: "title", title: "Expense", wrap: true }, dateColumn("expense_date", "Date"), amount, status,
      { key: "category", title: "Category", render: (row) => getExpenseCategoryLabel(String(row.category)) }, property,
      { key: "payment_mode", title: "Method", render: (row) => row.payment_mode ? label(String(row.payment_mode)) : "—" },
      { key: "vendor_name", title: "Vendor" }, { key: "bill_number", title: "Bill no." }, { key: "notes", title: "Notes", wrap: true }],
  },
  occupancy: {
    title: "Room availability", group: { key: "floor_id", title: "floors" },
    statuses: ["available", "occupied", "blocked", "occupied_full", "occupied_partial", "vacant", "maintenance", "inactive"],
    columns: [room, property, { key: "floor_name", title: "Floor" }, status,
      { key: "capacity", title: "Capacity", numeric: true }, { key: "occupied", title: "Occupied", numeric: true },
      { key: "vacant", title: "Available", numeric: true }, { key: "blocked", title: "Blocked", numeric: true }],
  },
  tenants: {
    title: "Tenant activity", statuses: ["move_in", "move_out"],
    columns: [tenant, badge("event", "Movement"), dateColumn("date", "Date"), property, room,
      { key: "stay_days", title: "Completed stay (days)", numeric: true }],
  },
  defaulters: {
    title: "Tenants with dues", statuses: ["pending", "disputed"], group: { key: "bucket", title: "age bands" }, sortBy: "aging_days",
    columns: [tenant, amount, dateColumn("pending_from", "Pending from"), { key: "aging_days", title: "Age (days)", numeric: true },
      status, property, room, { key: "phone", title: "Phone" }, { key: "bucket", title: "Age band" }],
  },
  maintenance: {
    title: "Request details", statuses: ["unresolved", "open", "in_progress", "finished", "completed", "resolved", "closed", "rejected"],
    columns: [{ key: "title", title: "Request", wrap: true }, status, dateColumn("created_at", "Raised"),
      dateColumn("updated_at", "Updated"), property, room, { key: "description", title: "Description", wrap: true }],
  },
};

function matchesStatus(row: Row, value: string) {
  if (!value) return true;
  if (value === "available") return Number(row.vacant) > 0;
  if (value === "occupied") return Number(row.occupied) > 0;
  if (value === "blocked") return Number(row.blocked) > 0;
  if (value === "unpaid") return row.status === "pending" || row.status === "disputed";
  if (value === "unresolved") return ticketState(row.status) === "open";
  if (value === "finished") return ticketState(row.status) === "completed";
  return (row.event ?? row.status) === value;
}

function Records({ section, rows }: { section: DetailSection; rows: Row[] }) {
  const { filters, navigate, today } = useReportFilters();
  const [search, setSearch] = useState("");
  const definition = definitions[section];
  const { group, columns, title, statuses } = definition;
  const single = filters.hostelIds.length === 1;
  const groups = useMemo(() => {
    const options = new Map<string, string>();
    if (!group) return options;
    if (section === "defaulters") options.set("older", "Over 30 days");
    for (const row of rows) {
      const key = String(row[group.key]);
      if (!options.has(key)) options.set(key, section === "occupancy"
        ? `${single ? "" : `${row.hostel_name} · `}${row.floor_name}` : groupLabel(section, key));
    }
    return options;
  }, [group, rows, section, single]);
  const matching = useMemo(() => {
    const text = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (!matchesStatus(row, filters.status)) return false;
      if (group && filters.group) {
        if (section === "defaulters" && filters.group === "older") {
          if (Number(row.aging_days) <= 30) return false;
        } else if (row[group.key] !== filters.group) return false;
      }
      return !text || columns.some(({ key }) => String(row[key] ?? "").replaceAll("_", " ").toLowerCase().includes(text));
    });
  }, [rows, columns, section, search, filters.status, filters.group, group]);
  const changed = Boolean(search || filters.group || filters.status);
  const live = section === "occupancy" || section === "defaulters";
  const sum = matching.reduce((total, row) => addMoney(total, Number(row.amount ?? 0)), 0);
  const hasAmount = columns.includes(amount);
  return (
    <ReportTable title={title} rows={matching} columns={columns} sortBy={definition.sortBy}
      description={<span aria-live="polite">{live ? `Today · ${formatDateInIndia(today)}` : rangeLabel(filters)} · {changed ? `${matching.length} of ${quantity(rows.length, "record")}` : quantity(rows.length, "record")}
        {hasAmount && matching.length > 0 && ` · ${money(sum)} shown`}
        {section === "financial" && !filters.status && " · Only paid rent counts towards cash flow"}
      </span>}
      empty={changed ? "No records match these filters." : live ? "No records in today’s snapshot." : "No records in this period."}
      fileName={`${section}-${live ? today : `${filters.startDate}_${filters.endDate}`}.csv`}
      controls={<div className="report-record-controls">
        <label className="relative min-w-0">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" className="h-9 pl-8 shadow-none" value={search} aria-label={`Search ${title.toLowerCase()}`}
            placeholder="Search records" onChange={(event) => setSearch(event.target.value)} />
        </label>
        <select aria-label={section === "tenants" ? "Movement type" : "Record status"} value={filters.status}
          onChange={(event) => navigate({ status: event.target.value }, "stay")}>
          <option value="">{section === "tenants" ? "All movements" : "All statuses"}</option>
          {statuses.map((value) => <option value={value} key={value}>{label(value)}</option>)}
        </select>
        {group && <select aria-label={`Filter ${group.title}`} value={filters.group}
          onChange={(event) => navigate({ group: event.target.value }, "stay")}>
          <option value="">All {group.title}</option>
          {filters.group && !groups.has(filters.group) && <option value={filters.group}>Selected {group.title}</option>}
          {[...groups].map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>}
        {changed && <button className="report-link" onClick={() => {
          setSearch(""); navigate({ group: "", status: "" }, "stay");
        }}><X /> Clear</button>}
      </div>} />
  );
}

export function ReportRecords({ section }: { section: DetailSection }) {
  const { query, navigate, recordRevision, recordsReady } = useReportFilters();
  const endpoint = section === "tenants" ? "occupancy" : section;
  const view = section === "tenants" ? "tenants" : "rows";
  const { data, error, retry } = useReportData<{ table: Row[] }>(`/api/reports/${endpoint}?${query}&view=${view}`);
  return (
    <div id="report-records" tabIndex={-1} ref={data || error ? recordsReady : undefined}>
      {error ? <ReportError message={error} retry={retry} /> : data ? <Records key={recordRevision} rows={data.table} section={section} />
        : <div role="status" aria-label="Loading records"><Skeleton className="h-56 w-full rounded-2xl" /></div>}
      {data && <button className="report-link ml-auto mt-3" onClick={() => navigate({})}><ArrowUp />Back to summary</button>}
    </div>
  );
}
