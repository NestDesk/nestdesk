"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  createContext,
  useContext,
} from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  type ColumnDef,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  Building2,
  CalendarDays,
  Download,
  Funnel,
  Home,
  IndianRupee,
  Loader2,
  Search,
  TrendingDown,
  TrendingUp,
  Users,
  ReceiptText,
  Wrench,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { cn } from "../../../lib/utils";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { DatePicker } from "../../../components/ui/DatePicker";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "../../../components/ui/popover";
import dynamic from "next/dynamic";
import { ListPagination } from "../../../components/ui/list-pagination";
import { exportToCSV } from "../../../lib/reports/exportUtils";
import { getStatusChipClass, getStatusLabel } from "../../../lib/status-theme";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Hostel {
  id: string;
  name: string;
}
interface Filters {
  startDate: string;
  endDate: string;
  hostelIds: string[];
}

function toDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getCurrentMonthRange() {
  const now = new Date();
  return {
    startDate: toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1)),
    endDate: toDateInputValue(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  };
}

function formatReportDate(value: string) {
  if (!value) return "Not set";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

interface FinancialKPI {
  totalCollected: number;
  totalExpenses: number;
  netOperatingIncome: number;
  outstandingDues: number;
}
interface FinancialChartRow {
  month: string;
  income: number;
  expenses: number;
  noi: number;
}
interface FinancialRow {
  id: string;
  tenant_name: string;
  room_number: string;
  hostel_name: string;
  amount: number;
  month: string;
  status: string;
  method: string;
  paid_on: string | null;
  receipt_number: string | null;
}

interface OccupancyKPI {
  totalBeds: number;
  occupiedBeds: number;
  vacancyRate: number;
  newMoveIns: number;
  moveOuts: number;
  avgStayDays: number;
}
interface OccupancyChartRow {
  property: string;
  totalRooms: number;
  occupiedFullRooms: number;
  occupiedPartialRooms: number;
  inactiveRooms: number;
  maintenanceRooms: number;
  vacantRooms: number;
}
interface OccupancyRow {
  id: string;
  room_number: string;
  hostel_name: string;
  capacity: number;
  occupied: number;
  vacant: number;
  status: string;
}

interface DefaultersKPI {
  totalDefaulters: number;
  totalOverdue: number;
  disputed: number;
  bucket30: number;
}
interface DefaultersRow {
  id: string;
  tenant_name: string;
  phone: string;
  room_number: string;
  hostel_name: string;
  amount: number;
  month: string;
  status: string;
  aging_days: number;
  bucket: string;
}

interface MaintenanceKPI {
  total: number;
  open: number;
  avgResolutionDays: number;
  completed: number;
}
interface ExpensesKPI {
  totalExpenses: number;
  paidExpenses: number;
  pendingExpenses: number;
  disputedExpenses: number;
}
interface ExpensesChartRow {
  month: string;
  amount: number;
}
interface ExpensesRow {
  id: string;
  title: string;
  category: string;
  hostel_name: string;
  amount: number;
  expense_date: string;
  status: string;
  payment_mode: string;
  vendor_name: string;
  bill_number: string;
  notes: string;
}
interface MaintenanceChartRow {
  property: string;
  total: number;
  open: number;
  completed: number;
}
interface MaintenanceRow {
  id: string;
  title: string;
  description: string;
  hostel_name: string;
  room_number: string;
  status: string;
  created_at: string;
  updated_at: string;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const FiltersCtx = createContext<{
  filters: Filters;
  set: (f: Partial<Filters>) => void;
}>({
  filters: { ...getCurrentMonthRange(), hostelIds: [] },
  set: () => {},
});
function useFilters() {
  return useContext(FiltersCtx);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}
function fmtNum(n: number) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n);
}
function monthLabel(s: string) {
  if (!s || s.length < 7) return s;
  const [y, m] = s.split("-");
  return new Date(Number(y), Number(m) - 1, 1).toLocaleString("en-IN", {
    month: "short",
    year: "2-digit",
  });
}

const ReportChart = dynamic(() => import("../../../components/reports/ReportChart").then((module) => module.ReportChart), { ssr: false });

async function fetchReport(endpoint: string, filters: Filters, options?: { view: string; signal: AbortSignal }) {
  const p = new URLSearchParams();
  if (filters.startDate) p.set("startDate", filters.startDate);
  if (filters.endDate) p.set("endDate", filters.endDate);
  if (filters.hostelIds.length) p.set("hostelIds", filters.hostelIds.join(","));
  if (options) p.set("view", options.view);
  const res = await fetch(`/api/reports/${endpoint}?${p}`, { signal: options?.signal });
  if (!res.ok) throw new Error(`Failed to load ${endpoint} report`);
  return res.json();
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KPICard({
  label,
  value,
  sub,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
}) {
  return (
    <article className="rounded-2xl border border-border/70 bg-card/95 p-4 shadow-sm transition-colors hover:border-primary/30 hover:bg-card">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-primary/10 p-2.5 text-primary shadow-sm shrink-0">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/90">
            {label}
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
          {sub && <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{sub}</p>}
        </div>
      </div>
    </article>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<string, string> = {
  occupied_full: "Fully occupied",
  occupied_partial: "Partially occupied",
  vacant: "Vacant",
  maintenance: "Maintenance",
  inactive: "Inactive",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-block rounded-full border px-2 py-0.5 text-xs font-medium capitalize",
        getStatusChipClass(status),
      )}
    >
      {getStatusLabel(status, STATUS_LABELS)}
    </span>
  );
}

// ─── Generic Table ────────────────────────────────────────────────────────────

type ReportColumn<T extends object> =
  | ColumnDef<T, string>
  | ColumnDef<T, number>
  | ColumnDef<T, boolean>
  | ColumnDef<T, Date>
  | ColumnDef<T, null>
  | ColumnDef<T, undefined>
  | ColumnDef<T, string | null>
  | ColumnDef<T, number | null>
  | ColumnDef<T, boolean | null>;

function ReportTable<T extends object>({
  columns,
  data,
  fileName,
}: {
  columns: ReportColumn<T>[];
  data: T[];
  fileName: string;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize: 30 } },
  });

  return (
    <section className="rounded-2xl border border-border/70 bg-card shadow-sm overflow-hidden">
      <div className="flex flex-col gap-3 border-b bg-muted/20 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Search records…"
            className="h-9 w-full rounded-xl border-border/70 pl-9 text-sm shadow-sm"
          />
          {globalFilter && (
            <button
              onClick={() => setGlobalFilter("")}
              className="absolute right-2 top-1/2 -translate-y-1/2"
            >
              <X className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          )}
        </div>
        <Button
          size="sm"
          variant="outline"
          className="h-9 w-full gap-1.5 rounded-xl text-xs lg:w-auto"
          onClick={() =>
            exportToCSV(data as Record<string, unknown>[], `${fileName}.csv`)
          }
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-[780px] w-full text-sm">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b bg-muted/30">
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap"
                    style={{
                      cursor: header.column.getCanSort() ? "pointer" : "default",
                    }}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <span className="inline-flex items-center gap-1">
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                      {header.column.getCanSort() && (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b last:border-0 hover:bg-muted/20 transition-colors"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="px-4 py-2.5 whitespace-nowrap text-sm"
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={100}
                  className="py-12 text-center text-sm text-muted-foreground"
                >
                  No records found for the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="border-t px-4 py-2.5 text-xs text-muted-foreground">
        {table.getFilteredRowModel().rows.length} row
        {table.getFilteredRowModel().rows.length !== 1 ? "s" : ""}
        <ListPagination page={table.getState().pagination.pageIndex + 1} total={table.getFilteredRowModel().rows.length} pageSize={30} onPageChange={(page) => table.setPageIndex(page - 1)} label="Report pagination" />
      </div>
    </section>
  );
}

// ─── TAB 1: Financial Cash Flow ───────────────────────────────────────────────

const finCol = createColumnHelper<FinancialRow>();
const finCols = [
  finCol.accessor("tenant_name", { header: "Tenant" }),
  finCol.accessor("hostel_name", { header: "Property" }),
  finCol.accessor("room_number", { header: "Room" }),
  finCol.accessor("amount", {
    header: "Amount",
    cell: (c) => fmt(c.getValue()),
    sortingFn: "basic",
  }),
  finCol.accessor("month", { header: "Month" }),
  finCol.accessor("status", {
    header: "Status",
    cell: (c) => <StatusBadge status={c.getValue()} />,
  }),
  finCol.accessor("method", { header: "Method" }),
  finCol.accessor("paid_on", {
    header: "Paid On",
    cell: (c) => c.getValue() ?? "—",
  }),
  finCol.accessor("receipt_number", {
    header: "Receipt",
    cell: (c) => c.getValue() ?? "—",
  }),
];

function useReportSections<KPI, Point, Row>(endpoint: "financial" | "expenses") {
  const { filters } = useFilters();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, retry] = useState(0);
  const [kpis, setKpis] = useState<KPI | null>(null);
  const [chart, setChart] = useState<Point[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [showRows, setShowRows] = useState(false);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [rowsError, setRowsError] = useState(false);
  const [rowsRevision, retryRows] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError(false);
    fetchReport(endpoint, filters, { view: "summary", signal: abort.signal })
      .then(({ data }) => {
        if (abort.signal.aborted) return;
        setKpis(data.kpis);
        setChart(data.chart);
      })
      .catch(() => { if (!abort.signal.aborted) setError(true); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [endpoint, filters, revision]);

  useEffect(() => {
    if (!showRows) return;
    const abort = new AbortController();
    setRowsLoading(true);
    setRowsError(false);
    fetchReport(endpoint, filters, { view: "rows", signal: abort.signal })
      .then(({ data }) => { if (!abort.signal.aborted) setRows(data.table); })
      .catch(() => { if (!abort.signal.aborted) setRowsError(true); })
      .finally(() => { if (!abort.signal.aborted) setRowsLoading(false); });
    return () => abort.abort();
  }, [endpoint, filters, showRows, rowsRevision]);

  return { loading, error, retry, kpis, chart, rows, showRows, setShowRows, rowsLoading, setRowsLoading, rowsError, retryRows };
}

function FinancialTab({ isDark }: { isDark: boolean }) {
  const { loading, error, retry, kpis, chart, rows, showRows, setShowRows, rowsLoading, setRowsLoading, rowsError, retryRows } = useReportSections<FinancialKPI, FinancialChartRow, FinancialRow>("financial");
  if (loading) return <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (error || !kpis) return <Button variant="outline" onClick={() => retry((value) => value + 1)}>Could not load financial report. Retry</Button>;

  const noi = kpis?.netOperatingIncome ?? 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KPICard
          label="Rent Collected"
          value={fmt(kpis?.totalCollected ?? 0)}
          icon={IndianRupee}
          sub="Paid in period"
        />
        <KPICard
          label="Total Expenses"
          value={fmt(kpis?.totalExpenses ?? 0)}
          icon={TrendingDown}
          sub="Paid expenses in period"
        />
        <KPICard
          label="Net Operating Income"
          value={fmt(noi)}
          icon={noi >= 0 ? TrendingUp : TrendingDown}
          sub={noi >= 0 ? "Surplus" : "Deficit"}
        />
        {/* <KPICard
          label="Outstanding Dues"
          value={fmt(kpis?.outstandingDues ?? 0)}
          icon={IndianRupee}
          sub="All pending / disputed"
        /> */}
      </div>

      {chart.length > 0 && (
        <div className="rounded-2xl border border-border/70 bg-card shadow-sm p-4">
          <p className="text-sm font-semibold mb-3">
            Monthly Rent Collected vs Expenses
          </p>
          <ReportChart
            id="fin-chart"
            type="bar"
            stacked={false}
            isDark={isDark}
            categories={chart.map((c) => monthLabel(c.month))}
            series={[
              { name: "Rent Collected", data: chart.map((c) => c.income) },
              { name: "Expenses", data: chart.map((c) => c.expenses) },
            ]}
            colors={["#6366f1", "#f59e0b"]}
            yFormatter={fmt}
          />
        </div>
      )}

      {!showRows ? (
        <Button type="button" variant="outline" onClick={() => { setRowsLoading(true); setShowRows(true); }}>View payment records</Button>
      ) : rowsLoading ? (
        <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : rowsError ? (
        <Button type="button" variant="outline" onClick={() => retryRows((value) => value + 1)}>Could not load payment records. Retry</Button>
      ) : (
        <ReportTable columns={finCols} data={rows} fileName="financial-report" />
      )}
    </div>
  );
}

// ─── TAB 2: Occupancy & Churn ─────────────────────────────────────────────────

const occCol = createColumnHelper<OccupancyRow>();
const occCols = [
  occCol.accessor("hostel_name", { header: "Property" }),
  occCol.accessor("room_number", { header: "Room" }),
  occCol.accessor("capacity", { header: "Capacity", sortingFn: "basic" }),
  occCol.accessor("occupied", { header: "Occupied", sortingFn: "basic" }),
  occCol.accessor("vacant", { header: "Vacant", sortingFn: "basic" }),
  occCol.accessor("status", {
    header: "Status",
    cell: (c) => <StatusBadge status={c.getValue()} />,
  }),
];

function OccupancyTab({ isDark }: { isDark: boolean }) {
  const { filters } = useFilters();
  const [loading, setLoading] = useState(false);
  const [kpis, setKpis] = useState<OccupancyKPI | null>(null);
  const [chart, setChart] = useState<OccupancyChartRow[]>([]);
  const [rows, setRows] = useState<OccupancyRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = (await fetchReport("occupancy", filters)) as {
        data: {
          kpis: OccupancyKPI;
          chart: OccupancyChartRow[];
          table: OccupancyRow[];
        };
      };
      setKpis(res.data.kpis);
      setChart(res.data.chart);
      setRows(res.data.table);
    } catch {
      toast.error("Failed to load occupancy report");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <KPICard
          label="Total Beds"
          value={fmtNum(kpis?.totalBeds ?? 0)}
          icon={Home}
          sub="Across all properties"
        />
        <KPICard
          label="Occupied Beds"
          value={fmtNum(kpis?.occupiedBeds ?? 0)}
          icon={Users}
          sub="Active tenants"
        />
        <KPICard
          label="Vacancy Rate"
          value={`${kpis?.vacancyRate ?? 0}%`}
          icon={Building2}
          sub="Empty beds / total"
        />
        <KPICard
          label="New Move-ins"
          value={fmtNum(kpis?.newMoveIns ?? 0)}
          icon={TrendingUp}
          sub="In selected period"
        />
        <KPICard
          label="Move-outs"
          value={fmtNum(kpis?.moveOuts ?? 0)}
          icon={TrendingDown}
          sub="In selected period"
        />
        <KPICard
          label="Avg Stay"
          value={`${kpis?.avgStayDays ?? 0}d`}
          icon={CalendarDays}
          sub="Across all tenants"
        />
      </div>

      {chart.length > 0 && (
        <div className="rounded-2xl border border-border/70 bg-card shadow-sm p-4">
          <p className="text-sm font-semibold mb-3">Room Status by Property</p>
          <ReportChart
            id="occ-chart"
            type="bar"
            stacked={false}
            isDark={isDark}
            categories={chart.map((c) => c.property)}
            series={[
              { name: "Total Rooms", data: chart.map((c) => c.totalRooms) },
              { name: "Vacant", data: chart.map((c) => c.vacantRooms) },
              {
                name: "Fully occupied",
                data: chart.map((c) => c.occupiedFullRooms),
              },
              {
                name: "Partially occupied",
                data: chart.map((c) => c.occupiedPartialRooms),
              },
              { name: "Inactive", data: chart.map((c) => c.inactiveRooms) },
              { name: "Maintenance", data: chart.map((c) => c.maintenanceRooms) },
            
            ]}
            colors={[
              "#ffc73a",
              "#2563eb",
              "#38bdf8",
              "#64748b",
              "#ad6d00",
              "#10b981",
            ]}
            yFormatter={fmtNum}
          />
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <ReportTable columns={occCols} data={rows} fileName="occupancy-report" />
      )}
    </div>
  );
}

// ─── TAB 3: Payment Defaulters ────────────────────────────────────────────────

const defCol = createColumnHelper<DefaultersRow>();
const defCols = [
  defCol.accessor("tenant_name", { header: "Tenant" }),
  defCol.accessor("phone", { header: "Phone" }),
  defCol.accessor("hostel_name", { header: "Property" }),
  defCol.accessor("room_number", { header: "Room" }),
  defCol.accessor("amount", {
    header: "Pending Till Today",
    cell: (c) => fmt(c.getValue()),
    sortingFn: "basic",
  }),
  defCol.accessor("month", { header: "Month" }),
  defCol.accessor("status", {
    header: "Status",
    cell: (c) => <StatusBadge status={c.getValue()} />,
  }),
  defCol.accessor("aging_days", { header: "Aging (days)", sortingFn: "basic" }),
  defCol.accessor("bucket", { header: "Bucket" }),
];

function DefaultersTab({ isDark }: { isDark: boolean }) {
  const { filters } = useFilters();
  const [loading, setLoading] = useState(false);
  const [kpis, setKpis] = useState<DefaultersKPI | null>(null);
  const [rows, setRows] = useState<DefaultersRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = (await fetchReport("defaulters", filters)) as {
        data: { kpis: DefaultersKPI; table: DefaultersRow[] };
      };
      setKpis(res.data.kpis);
      setRows(res.data.table);
    } catch {
      toast.error("Failed to load defaulters report");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const buckets = useMemo(() => {
    const bMap = new Map<string, number>();
    for (const r of rows) bMap.set(r.bucket, (bMap.get(r.bucket) ?? 0) + r.amount);
    return Array.from(bMap.entries()).map(([b, amount]) => ({ bucket: b, amount }));
  }, [rows]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KPICard
          label="Defaulters"
          value={fmtNum(kpis?.totalDefaulters ?? 0)}
          icon={Users}
          sub="Unique tenants with dues"
        />
        <KPICard
          label="Total Overdue"
          value={fmt(kpis?.totalOverdue ?? 0)}
          icon={IndianRupee}
          sub="All unpaid amounts"
        />
        <KPICard
          label="Disputed"
          value={fmt(kpis?.disputed ?? 0)}
          icon={TrendingDown}
          sub="Status = disputed"
        />
        <KPICard
          label="0–30 Day Dues"
          value={fmt(kpis?.bucket30 ?? 0)}
          icon={CalendarDays}
          sub="Early warning bucket"
        />
      </div>

      {buckets.length > 0 && (
        <div className="rounded-2xl border border-border/70 bg-card shadow-sm p-4">
          <p className="text-sm font-semibold mb-3">Overdue by Aging Bucket</p>
          <ReportChart
            id="def-chart"
            type="bar"
            isDark={isDark}
            categories={buckets.map((b) => b.bucket)}
            series={[{ name: "Amount Overdue", data: buckets.map((b) => b.amount) }]}
            colors={["#ef4444"]}
            yFormatter={fmt}
          />
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <ReportTable columns={defCols} data={rows} fileName="defaulters-report" />
      )}
    </div>
  );
}

// ─── TAB 2.5: Expenses & Spend ──────────────────────────────────────────────

const expCol = createColumnHelper<ExpensesRow>();
const expCols = [
  expCol.accessor("title", { header: "Title" }),
  expCol.accessor("category", { header: "Category" }),
  expCol.accessor("hostel_name", { header: "Property" }),
  expCol.accessor("amount", {
    header: "Amount",
    cell: (c) => fmt(c.getValue()),
    sortingFn: "basic",
  }),
  expCol.accessor("expense_date", { header: "Date" }),
  expCol.accessor("status", {
    header: "Status",
    cell: (c) => <StatusBadge status={c.getValue()} />,
  }),
  expCol.accessor("payment_mode", { header: "Payment Mode" }),
  expCol.accessor("vendor_name", { header: "Vendor" }),
  expCol.accessor("bill_number", { header: "Bill No." }),
  expCol.accessor("notes", { header: "Notes" }),
];

function ExpensesTab({ isDark }: { isDark: boolean }) {
  const { loading, error, retry, kpis, chart, rows, showRows, setShowRows, rowsLoading, setRowsLoading, rowsError, retryRows } = useReportSections<ExpensesKPI, ExpensesChartRow, ExpensesRow>("expenses");
  if (loading) return <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (error || !kpis) return <Button variant="outline" onClick={() => retry((value) => value + 1)}>Could not load expenses report. Retry</Button>;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KPICard label="Total Expenses" value={fmt(kpis?.totalExpenses ?? 0)} icon={IndianRupee} sub="All recorded expenses" />
        <KPICard label="Paid" value={fmt(kpis?.paidExpenses ?? 0)} icon={TrendingUp} sub="Completed payments" />
        <KPICard label="Pending" value={fmt(kpis?.pendingExpenses ?? 0)} icon={CalendarDays} sub="Still outstanding" />
        <KPICard label="Disputed" value={fmt(kpis?.disputedExpenses ?? 0)} icon={TrendingDown} sub="Needs review" />
      </div>

      {chart.length > 0 && (
        <div className="rounded-2xl border border-border/70 bg-card shadow-sm p-4">
          <p className="text-sm font-semibold mb-3">Monthly Expense Spend</p>
          <ReportChart
            id="exp-chart"
            type="bar"
            isDark={isDark}
            categories={chart.map((c) => monthLabel(c.month))}
            series={[{ name: "Expenses", data: chart.map((c) => c.amount) }]}
            colors={["#f59e0b"]}
            yFormatter={fmt}
          />
        </div>
      )}

      {!showRows ? (
        <Button type="button" variant="outline" onClick={() => { setRowsLoading(true); setShowRows(true); }}>View expense records</Button>
      ) : rowsLoading ? (
        <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : rowsError ? (
        <Button type="button" variant="outline" onClick={() => retryRows((value) => value + 1)}>Could not load expense records. Retry</Button>
      ) : (
        <ReportTable columns={expCols} data={rows} fileName="expenses-report" />
      )}
    </div>
  );
}

// ─── TAB 4: Maintenance & Operations ─────────────────────────────────────────

const mntCol = createColumnHelper<MaintenanceRow>();
const mntCols = [
  mntCol.accessor("title", { header: "Title" }),
  mntCol.accessor("description", { header: "Description" }),
  mntCol.accessor("hostel_name", { header: "Property" }),
  mntCol.accessor("room_number", { header: "Room" }),
  mntCol.accessor("status", {
    header: "Status",
    cell: (c) => <StatusBadge status={c.getValue()} />,
  }),
  mntCol.accessor("created_at", { header: "Raised" }),
  mntCol.accessor("updated_at", { header: "Updated" }),
];

function MaintenanceTab({ isDark }: { isDark: boolean }) {
  const { filters } = useFilters();
  const [loading, setLoading] = useState(false);
  const [kpis, setKpis] = useState<MaintenanceKPI | null>(null);
  const [chart, setChart] = useState<MaintenanceChartRow[]>([]);
  const [rows, setRows] = useState<MaintenanceRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = (await fetchReport("maintenance", filters)) as {
        data: {
          kpis: MaintenanceKPI;
          chart: MaintenanceChartRow[];
          table: MaintenanceRow[];
        };
      };
      setKpis(res.data.kpis);
      setChart(res.data.chart);
      setRows(res.data.table);
    } catch {
      toast.error("Failed to load maintenance report");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KPICard
          label="Total Tickets"
          value={fmtNum(kpis?.total ?? 0)}
          icon={Wrench}
          sub="All in period"
        />
        <KPICard
          label="Open Backlog"
          value={fmtNum(kpis?.open ?? 0)}
          icon={TrendingDown}
          sub="Open / in progress"
        />
        <KPICard
          label="Completed"
          value={fmtNum(kpis?.completed ?? 0)}
          icon={TrendingUp}
          sub="Resolved tickets"
        />
        <KPICard
          label="Avg Resolution"
          value={`${kpis?.avgResolutionDays ?? 0}d`}
          icon={CalendarDays}
          sub="Days to close"
        />
      </div>

      {chart.length > 0 && (
        <div className="rounded-2xl border border-border/70 bg-card shadow-sm p-4">
          <p className="text-sm font-semibold mb-3">Tickets by Property</p>
          <ReportChart
            id="mnt-chart"
            type="bar"
            stacked
            isDark={isDark}
            categories={chart.map((c) => c.property)}
            series={[
              { name: "Open", data: chart.map((c) => c.open) },
              { name: "Completed", data: chart.map((c) => c.completed) },
            ]}
            colors={["#f59e0b", "#10b981"]}
            yFormatter={fmtNum}
          />
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <ReportTable columns={mntCols} data={rows} fileName="maintenance-report" />
      )}
    </div>
  );
}

// ─── Tab definitions ──────────────────────────────────────────────────────────

const TABS = [
  { id: "financial", label: "Cash Flow", icon: IndianRupee },
  { id: "expenses", label: "Expenses", icon: ReceiptText },
  { id: "occupancy", label: "Occupancy", icon: Building2 },
  { id: "defaulters", label: "Defaulters", icon: Users },
  { id: "maintenance", label: "Maintenance", icon: Wrench },
] as const;
type TabId = (typeof TABS)[number]["id"];

// ─── Filters Bar ──────────────────────────────────────────────────────────────

function FiltersBar({ hostels }: { hostels: Hostel[] }) {
  const { filters, set } = useFilters();
  const hasActivePropertyFilter = filters.hostelIds.length > 0;
  const currentMonth = getCurrentMonthRange();

  return (
    <section className="rounded-2xl border border-border/70 bg-card/95 px-2 py-1 shadow-sm sm:px-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">Reporting period</p>
          <p className="truncate text-sm font-semibold text-foreground">
            {formatReportDate(filters.startDate)} <span className="px-1 text-muted-foreground">-</span>{" "}
            {formatReportDate(filters.endDate)}
          </p>
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label="Open report filters"
              title="Open report filters"
              className={cn("shrink-0", hasActivePropertyFilter && "border-primary text-primary")}
            >
              <Funnel className="h-4 w-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="max-h-[calc(100dvh-1rem)] w-[min(20rem,calc(100vw-1rem))] max-w-[calc(100vw-1rem)] overflow-y-auto p-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Funnel className="h-3.5 w-3.5 text-primary" />
                <h2 className="text-sm font-semibold text-foreground">Report filters</h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => set({ ...currentMonth, hostelIds: [] })}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Reset
                </button>
                <PopoverClose
                  aria-label="Close report filters"
                  title="Close report filters"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </PopoverClose>
              </div>
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Date range</span>
                <div className="grid grid-cols-2 gap-2">
                  <DatePicker
                    value={filters.startDate}
                    onChange={(v) => set({ startDate: v })}
                    placeholder="From"
                    buttonClassName="gap-1 px-2 text-xs"
                    max={filters.endDate || undefined}
                  />
                  <DatePicker
                    value={filters.endDate}
                    onChange={(v) => set({ endDate: v })}
                    placeholder="To"
                    buttonClassName="gap-1 px-2 text-xs"
                    min={filters.startDate || undefined}
                  />
                </div>
              </div>
              {hostels.length > 0 && (
                <div className="space-y-1">
                  <span className="text-xs font-medium text-muted-foreground">Property</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => set({ hostelIds: [] })}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                        !hasActivePropertyFilter
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border hover:bg-muted",
                      )}
                    >
                      All
                    </button>
                    {hostels.map((h) => (
                      <button
                        type="button"
                        key={h.id}
                        onClick={() => {
                          const on = filters.hostelIds.includes(h.id);
                          set({
                            hostelIds: on
                              ? filters.hostelIds.filter((x) => x !== h.id)
                              : [...filters.hostelIds, h.id],
                          });
                        }}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                          filters.hostelIds.includes(h.id)
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border hover:bg-muted",
                        )}
                      >
                        {h.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </section>
  );
}

// ─── Shell ────────────────────────────────────────────────────────────────────

function ReportsShell() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>("financial");
  const [filters, setFiltersState] = useState<Filters>(() => {
    const currentMonth = getCurrentMonthRange();
    return {
    startDate: searchParams?.get("startDate") ?? currentMonth.startDate,
    endDate: searchParams?.get("endDate") ?? currentMonth.endDate,
    hostelIds: searchParams?.get("hostelIds")
      ? searchParams.get("hostelIds")!.split(",")
      : [],
    };
  });
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  useEffect(() => {
    const p = new URLSearchParams();
    if (filters.startDate) p.set("startDate", filters.startDate);
    if (filters.endDate) p.set("endDate", filters.endDate);
    if (filters.hostelIds.length) p.set("hostelIds", filters.hostelIds.join(","));
    const qs = p.toString();
    router.replace(`/reports${qs ? `?${qs}` : ""}`, { scroll: false });
  }, [filters, router]);

  useEffect(() => {
    fetch("/api/hostels", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) =>
        setHostels(
          (j.hostels ?? []).map((h: { id: string; name: string }) => ({
            id: h.id,
            name: h.name,
          })),
        ),
      )
      .catch(() => {});
  }, []);

  const ctxValue = useMemo(
    () => ({
      filters,
      set: (f: Partial<Filters>) => setFiltersState((prev) => ({ ...prev, ...f })),
    }),
    [filters],
  );

  return (
    <FiltersCtx.Provider value={ctxValue}>
      <div className="space-y-2">
        <div className="sticky top-0 z-20 rounded-2xl border border-border/60 bg-background/90 p-2 shadow-sm backdrop-blur-md">
          <FiltersBar hostels={hostels} />
        </div>

        {/* tab strip */}
        <div className="flex gap-1 rounded-2xl border border-border/70 bg-card p-1 shadow-sm w-full overflow-x-auto">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={cn(
                "flex min-w-max items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-all whitespace-nowrap sm:flex-1 sm:justify-center",
                activeTab === id
                  ? "bg-primary text-primary-foreground shadow"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </button>
          ))}
        </div>

        {activeTab === "financial" && <FinancialTab isDark={isDark} />}
        {activeTab === "expenses" && <ExpensesTab isDark={isDark} />}
        {activeTab === "occupancy" && <OccupancyTab isDark={isDark} />}
        {activeTab === "defaulters" && <DefaultersTab isDark={isDark} />}
        {activeTab === "maintenance" && <MaintenanceTab isDark={isDark} />}
      </div>
    </FiltersCtx.Provider>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ReportsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl">
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <ReportsShell />
      </Suspense>
    </main>
  );
}
