"use client";

import "./payments.css";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, Building2, CalendarDays, Download, FileDown, Loader2, Pencil, Plus, Receipt, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import {
  RecordPaymentModal,
  type PaymentMethod,
  type PaymentStatus,
  type RecordPaymentTenantOption,
} from "../../../components/payments/RecordPaymentModal";
import { Input } from "../../../components/ui/input";
import { PaymentCustomDates, type PaymentDateRange } from "../../../components/payments/PaymentCustomDates";
import { PaymentDialog } from "../../../components/payments/PaymentDialog";
import { DirectorySelect, DirectoryToolbar } from "../../../components/ui/DirectoryToolbar";
import { ValueInfo } from "../../../components/ui/value-info";
import { PaymentSelect } from "../../../components/payments/PaymentsFilters";
import { PaymentStatusBadge, PaymentsHistory, paymentSorts, type PaymentRow } from "../../../components/payments/PaymentsHistory";
import { PaymentsSummary, type PaymentSummaryData } from "../../../components/payments/PaymentsSummary";
import { PaymentsTabs, type PaymentsView } from "../../../components/payments/PaymentsTabs";
import type { PaymentLedgerRow } from "../../../lib/payment-ledger";
import { LedgerTotals, PaymentsLedger, ledgerSorts, selectLedger, type LedgerSort, type LedgerStatus } from "../../../components/payments/PaymentsLedger";
import { PaymentsLedgerSkeleton } from "../../../components/payments/PaymentsLedgerSkeleton";
import { formatDateInIndia, getMonthRange, toIndianDateString } from "../../../lib/date";
import { printInvoice } from "../../../lib/invoice";

type PaymentMethodTotal = {
  method: PaymentMethod | null;
  paid_count: number;
  disputed_count: number;
  paid_amount: number;
  disputed_amount: number;
};
type TenantOption = RecordPaymentTenantOption;

type HostelOption = {
  id: string;
  name: string;
  location: string | null;
};

type EditDraft = {
  status: PaymentStatus;
  method: PaymentMethod | "";
  notes: string;
  amount: string;
  paid_on: string;
  startDate: string;
  endDate: string;
};

const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank Transfer",
  other: "Other",
};

const PAYMENTS_PER_PAGE = 30;

type Period = "this-month" | "last-month" | "all" | "custom";
type PeriodFilter = { preset: Period; range?: PaymentDateRange };

const VIEW_LABEL: Record<PaymentsView, string> = {
  ledger: "Rent collection",
  payments: "Payment history",
  summary: "Collection summary",
};

type PaymentResponse = {
  payments?: PaymentRow[];
  ledger?: PaymentLedgerRow[];
  monthStart?: string;
  methods?: PaymentMethodTotal[];
  total?: number;
  hostels: HostelOption[];
};

const DEFAULT_PERIOD: PeriodFilter = { preset: "this-month" };

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const rupeesWithPaise = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

function formatAmount(n: number) {
  return (Number.isInteger(n) ? rupees : rupeesWithPaise).format(n);
}

function formatBillingPeriod(payment: PaymentRow) {
  const { from, to } = getMonthRange(0, payment.month.slice(0, 7));
  return `${formatDateShort(payment.billing_start || from)} – ${formatDateShort(payment.billing_end || to)}`;
}

function resolvePeriod(filter: PeriodFilter): PaymentDateRange {
  if (filter.preset === "all") return { from: "", to: "" };
  return filter.range ?? getMonthRange(filter.preset === "last-month" ? -1 : 0);
}

function formatDateShort(dateStr: string) {
  return formatDateInIndia(dateStr, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatPropertyAddress(payment: PaymentRow) {
  const parts = [
    payment.hostel_address,
    payment.hostel_city,
    payment.hostel_state,
    payment.hostel_pincode,
  ]
    .filter(Boolean)
    .map((value) => String(value).trim())
    .filter(Boolean);

  const uniqueParts: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const normalized = part.replace(/\s+/g, " ").toLowerCase();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      uniqueParts.push(part);
    }
  }

  return uniqueParts.join(", ");
}

const EXPORT_COLUMNS = [
  "Property", "Address", "GST number", "PAN number", "Room", "Tenant", "Billing period",
  "Amount (INR)", "Payment date", "Method", "Status", "Receipt", "Paid at", "Created at", "Updated at", "Notes",
];

function exportFields(payment: PaymentRow, amount: string) {
  return [
    payment.hostel_name,
    formatPropertyAddress(payment),
    payment.hostel_gst_number ?? "",
    payment.hostel_pan_number ?? "",
    payment.room_number ?? "",
    payment.tenant_name,
    formatBillingPeriod(payment),
    amount,
    formatDateShort(payment.paid_on),
    payment.method ? METHOD_LABEL[payment.method] : "",
    payment.status,
    payment.receipt_number ?? "",
    payment.paid_at ? formatDateShort(payment.paid_at) : "",
    payment.created_at ? formatDateShort(payment.created_at) : "",
    payment.updated_at ? formatDateShort(payment.updated_at) : "",
    payment.notes ?? "",
  ];
}

function todayISO() {
  return toIndianDateString();
}

function getMonthEndDate(value: string) {
  return getMonthRange(0, value.slice(0, 7)).to;
}

export default function OwnerPaymentsPage() {
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [tenantsLoading, setTenantsLoading] = useState(false);
  const [result, setResult] = useState<{ key: string; data?: PaymentResponse }>();
  const [page, setPage] = useState(1);
  const [revision, refresh] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const [property, setProperty] = useState("all");
  const [historySearch, setHistorySearch] = useState("");
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | PaymentStatus>("all");
  const [ledgerStatus, setLedgerStatus] = useState<LedgerStatus>("all");
  const [ledgerSort, setLedgerSort] = useState<LedgerSort>("room");
  const [historyPeriod, setHistoryPeriod] = useState<PeriodFilter>(DEFAULT_PERIOD);
  const [summaryPeriod, setSummaryPeriod] = useState<PeriodFilter>(DEFAULT_PERIOD);
  const [sort, setSort] = useState<(typeof paymentSorts)[number]>(paymentSorts[0]);
  const [activeTab, setActiveTab] = useState<PaymentsView>("ledger");

  const [recordOpen, setRecordOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<PaymentRow | null>(null);
  const [paymentAction, setPaymentAction] = useState<"details" | "edit" | "delete">("details");
  const [editDraft, setEditDraft] = useState<EditDraft>({
    status: "paid",
    method: "",
    notes: "",
    amount: "",
    paid_on: todayISO(),
    startDate: todayISO(),
    endDate: todayISO(),
  });
  const [actionBusy, setActionBusy] = useState(false);

  const isLedger = activeTab === "ledger";
  const isHistory = activeTab === "payments";
  const period = isHistory ? historyPeriod : isLedger ? DEFAULT_PERIOD : summaryPeriod;
  const setPeriod = isHistory ? setHistoryPeriod : setSummaryPeriod;
  const { from, to } = resolvePeriod(period);
  const search = isHistory ? historySearch : ledgerSearch;
  const changedSettings = [
    property !== "all",
    period.preset !== "this-month",
    isHistory && filterStatus !== "all",
    isHistory && sort.value !== "newest",
    isLedger && ledgerStatus !== "all",
    isLedger && ledgerSort !== "room",
  ].filter(Boolean).length;
  const hasActiveFilters = changedSettings > 0 || ((isHistory || isLedger) && Boolean(search));

  function resetFilters() {
    setProperty("all");
    setPage(1);
    if (!isLedger) setPeriod(DEFAULT_PERIOD);
    if (isHistory) {
      setHistorySearch("");
      setFilterStatus("all");
      setSort(paymentSorts[0]);
    }
    if (isLedger) {
      setLedgerSearch("");
      setLedgerStatus("all");
      setLedgerSort("room");
    }
    if (isHistory || isLedger) document.getElementById(`${activeTab}-search`)?.focus();
  }

  function changePeriod(preset: Period) {
    // Keep the applied range until the owner submits the custom dates.
    setPeriod(preset === "custom" ? { preset, range: { from, to } } : { preset });
    setPage(1);
  }

  const query = new URLSearchParams({ view: isHistory ? "page" : activeTab });
  if (property !== "all") query.set("hostel_id", property);
  if (!isLedger && from) query.set("from", from);
  if (!isLedger && to) query.set("to", to);
  if (isHistory && search.trim()) query.set("q", search.trim());
  if (isHistory && filterStatus !== "all") query.set("status", filterStatus);
  if (isHistory && sort.value !== "newest") query.set("sort", JSON.stringify([{ id: sort.column, desc: sort.desc }]));

  const queryKey = query.toString();
  const requestKey = `${queryKey}|${page}|${revision}`;
  const loading = result?.key !== requestKey;
  const data = loading ? undefined : result?.data;
  const readError = !loading && !data;
  const payments = data?.payments ?? [];
  const ledger = useMemo(
    () => selectLedger(data?.ledger ?? [], ledgerSearch, ledgerStatus, ledgerSort),
    [data?.ledger, ledgerSearch, ledgerStatus, ledgerSort],
  );
  const total = data?.total ?? 0;
  const previousTotal = result?.key.startsWith(`${queryKey}|`) ? result.data?.total ?? 0 : 0;
  const lastPage = Math.ceil(previousTotal / PAYMENTS_PER_PAGE);

  useEffect(() => {
    const request = new AbortController();
    const params = new URLSearchParams(queryKey);
    if (params.get("view") === "page") {
      params.set("offset", String((page - 1) * PAYMENTS_PER_PAGE));
      params.set("limit", String(PAYMENTS_PER_PAGE));
    }

    async function load() {
      try {
        const response = await fetch("/api/payments?" + params, { cache: "no-store", signal: request.signal });
        if (!response.ok) throw new Error("Could not load payments.");
        const payload: PaymentResponse = await response.json();
        if (request.signal.aborted) return;
        const finalPage = Math.max(1, Math.ceil((payload.total ?? 0) / PAYMENTS_PER_PAGE));
        if (page > finalPage) {
          setPage(finalPage);
          return;
        }
        setHostels(payload.hostels);
        setResult({ key: requestKey, data: payload });
      } catch {
        if (!request.signal.aborted) setResult({ key: requestKey });
      }
    }

    const timer = window.setTimeout(load, params.has("q") ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      request.abort();
    };
  }, [queryKey, page, requestKey]);

  async function loadTenants() {
    setTenantsLoading(true);
    try {
      const response = await fetch("/api/payments?view=picker", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load tenants.");
      const { tenants: options } = await response.json() as { tenants: TenantOption[] };
      setTenants(options);
    } catch {
      toast.error("Could not load tenants. Reopen the form to try again.");
    } finally {
      setTenantsLoading(false);
    }
  }

  const paymentSummary: PaymentSummaryData = {
    paidCount: 0,
    paidAmount: 0,
    disputedCount: 0,
    disputedAmount: 0,
    byMethod: {},
  };
  for (const method of data?.methods ?? []) {
    paymentSummary.paidCount += method.paid_count;
    paymentSummary.paidAmount += method.paid_amount;
    paymentSummary.disputedCount += method.disputed_count;
    paymentSummary.disputedAmount += method.disputed_amount;
    if (method.paid_count > 0) {
      paymentSummary.byMethod[method.method ?? "unspecified"] = {
        label: method.method ? METHOD_LABEL[method.method] : "Not specified",
        count: method.paid_count,
        amount: method.paid_amount,
      };
    }
  }

  async function loadExportRows() {
    setExporting(true);
    try {
      const params = new URLSearchParams(queryKey);
      const rows: PaymentRow[] = [];
      let totalRows: number;
      do {
        params.set("offset", String(rows.length));
        params.set("limit", "100");
        const response = await fetch("/api/payments?" + params, { cache: "no-store" });
        if (!response.ok) throw new Error("Could not export payments.");
        const batch = await response.json() as { payments: PaymentRow[]; total: number };
        rows.push(...batch.payments);
        totalRows = batch.total;
        if (batch.payments.length === 0) break;
      } while (rows.length < totalRows);
      return rows;
    } catch {
      toast.error("Could not export payments. Please try again.");
      return null;
    } finally {
      setExporting(false);
    }
  }

  async function downloadCsv() {
    const rows = await loadExportRows();
    if (!rows) return;
    const csv = [EXPORT_COLUMNS.join(",")];

    for (const payment of rows) {
      const fields = exportFields(payment, String(payment.amount));
      csv.push(fields.map((value) => {
        const cell = /^[\t\r\n]|^\s*[=+@-]/.test(value) ? "'" + value : value;
        return `"${cell.replace(/"/g, '""')}"`;
      }).join(","));
    }

    const blob = new Blob(["\uFEFF", csv.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `payments-${todayISO()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setExportOpen(false);
  }

  async function downloadPdf() {
    const win = window.open("", "_blank");
    if (!win) {
      toast.error("Pop-up blocked. Please allow pop-ups and try again.");
      return;
    }
    win.opener = null;
    win.document.body.textContent = "Preparing payment export…";
    const rows = await loadExportRows();
    if (!rows) {
      win.close();
      return;
    }
    if (win.closed) return;

    win.document.open();
    win.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Payment history</title>
  <style>
    @page { size: landscape; margin: 12mm; }
    body { font: 12px system-ui, sans-serif; color: #111827; }
    h1 { font-size: 20px; }
    table { width: 100%; border-collapse: collapse; font-size: 10px; overflow-wrap: anywhere; }
    th, td { padding: 6px; border: 1px solid #d1d5db; text-align: left; vertical-align: top; }
    th { background: #f3f4f6; }
  </style>
</head>
<body>
  <h1>Payment history</h1>
  <p></p>
  <table><thead><tr></tr></thead><tbody></tbody></table>
</body>
</html>`);
    win.document.close();

    const scope = win.document.querySelector("p")!;
    scope.textContent = `${scopeLabel} · ${rows.length} matching records`;
    const headerRow = win.document.querySelector("thead tr")!;
    for (const label of EXPORT_COLUMNS) {
      const cell = win.document.createElement("th");
      cell.scope = "col";
      cell.textContent = label;
      headerRow.append(cell);
    }
    const body = win.document.querySelector("tbody")!;
    for (const payment of rows) {
      const row = body.insertRow();
      for (const field of exportFields(payment, formatAmount(payment.amount))) {
        row.insertCell().textContent = field;
      }
    }

    win.focus();
    setTimeout(() => { if (!win.closed) win.print(); }, 300);
    setExportOpen(false);
  }

  /* ------------------------------------------------------------------ */
  /* Actions                                                              */
  /* ------------------------------------------------------------------ */
  function openRecordModal() {
    setTenants([]);
    void loadTenants();
    setRecordOpen(true);
  }
  function closeRecordModal() {
    setRecordOpen(false);
  }

  function openEditModal(payment: PaymentRow) {
    setEditDraft({
      status: payment.status,
      method: payment.method ?? "",
      notes: payment.notes ?? "",
      amount: String(payment.amount),
      paid_on: payment.paid_on ?? todayISO(),
      startDate: payment.billing_start || getMonthRange(0, payment.month.slice(0, 7)).from,
      endDate: payment.billing_end || payment.tenant_move_out_date || getMonthEndDate(payment.month),
    });
    setPaymentAction("edit");
  }

  function openDetailModal(payment: PaymentRow) {
    setPaymentAction("details");
    setSelectedPayment(payment);
  }

  async function confirmDelete() {
    if (!selectedPayment || actionBusy) return;
    setActionBusy(true);
    try {
      const response = await fetch(`/api/payments/${selectedPayment.id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload.error ?? "Could not delete payment.");
        return;
      }
      setSelectedPayment(null);
      refresh((current) => current + 1);
      toast.success("Payment deleted.");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleEditSave() {
    if (!selectedPayment || actionBusy) return;
    const amount = parseFloat(editDraft.amount);
    if (isNaN(amount) || amount < 0) {
      toast.error("Enter a valid amount.");
      return;
    }

    if (!editDraft.startDate || !editDraft.endDate) {
      toast.error("Please select billing start and end dates.");
      return;
    }
    if (editDraft.endDate < editDraft.startDate) {
      toast.error("Billing end cannot be before billing start.");
      return;
    }

    const current = selectedPayment;
    const payload: Record<string, unknown> = {};
    if (editDraft.status !== current.status)
      payload.status = editDraft.status;
    if ((editDraft.method || null) !== current.method)
      payload.method = editDraft.method || null;
    if ((editDraft.notes.trim() || null) !== current.notes)
      payload.notes = editDraft.notes.trim() || null;
    if (amount !== Number(current.amount)) payload.amount = amount;
    if (editDraft.paid_on !== current.paid_on)
      payload.paid_on = editDraft.paid_on;
    if (editDraft.startDate !== current.billing_start)
      payload.billing_start = editDraft.startDate;
    if (editDraft.endDate !== current.billing_end)
      payload.billing_end = editDraft.endDate;
    const monthValue = editDraft.startDate.slice(0, 7);
    if (monthValue !== current.month.slice(0, 7)) {
      payload.month = monthValue;
    }

    if (Object.keys(payload).length === 0) {
      toast.info("No changes made.");
      setSelectedPayment(null);
      return;
    }

    setActionBusy(true);
    try {
      const res = await fetch(`/api/payments/${current.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Could not update payment.");
        return;
      }
      refresh((current) => current + 1);
      toast.success("Payment updated.");
      setSelectedPayment(null);
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setActionBusy(false);
    }
  }

  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  const rangeLabel = !from || !to ? "All dates"
    : from === to ? formatDateShort(to)
    : sameMonth ? `${Number(from.slice(-2))}–${formatDateShort(to)}`
    : `${formatDateShort(from)} – ${formatDateShort(to)}`;
  const propertyName = hostels.find((hostel) => hostel.id === property)?.name ?? "All properties";
  const scopeLabel = `${propertyName} · Payment date: ${rangeLabel}`;
  const displayPeriod = period.preset === "this-month" || period.preset === "last-month"
    ? formatDateInIndia(isLedger && data?.monthStart ? data.monthStart : from, { month: "long", year: "numeric" })
    : rangeLabel;
  const offset = (page - 1) * PAYMENTS_PER_PAGE;
  const ranges = total > PAYMENTS_PER_PAGE ? `${offset + 1}–${offset + payments.length} of ${total}` : String(total);

  const propertySelect = (
    <DirectorySelect label="Property" icon={Building2} value={property} onChange={(value) => {
      setProperty(value);
      setPage(1);
    }}>
      <option value="all">All properties</option>
      {hostels.map((hostel) => <option key={hostel.id} value={hostel.id}>{hostel.name}</option>)}
    </DirectorySelect>
  );
  const dateSelect = (
    <DirectorySelect label="Payment date" icon={CalendarDays} value={period.preset} onChange={changePeriod}>
      <option value="this-month">This month</option>
      <option value="last-month">Last month</option>
      <option value="all">All dates</option>
      <option value="custom">Custom range</option>
    </DirectorySelect>
  );
  const customDates = period.preset === "custom" && (
    <PaymentCustomDates
      key={activeTab}
      range={from && to ? { from, to } : getMonthRange()}
      onApply={(range) => { setPeriod({ preset: "custom", range }); setPage(1); }}
    />
  );

  return (
    <div className="payments-workspace">
      <h1 className="sr-only">Payments</h1>
      <header className="payment-header">
        <PaymentsTabs activeTab={activeTab} onTabChange={(tab) => {
          if (tab !== activeTab) {
            setActiveTab(tab);
            setPage(1);
          }
        }} />
        <div className="payment-period">
          <div className="min-w-0">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              {isLedger ? (
                <ValueInfo
                  label="Rent collection"
                  detail="Rent is the full agreed monthly amount. Paid counts confirmed payments dated this month. Due is the remaining rent for each tenant, never less than zero. Totals reflect the current filters."
                >
                  {displayPeriod}
                </ValueInfo>
              ) : displayPeriod}
            </h2>
            {!isLedger && <p className="text-xs text-muted-foreground">By payment date</p>}
          </div>
          <Button type="button" size="sm" variant="outline" onClick={openRecordModal}>
            <Plus aria-hidden="true" /> Record payment
          </Button>
        </div>
      </header>

      {(["ledger", "payments", "summary"] as const).filter((tab) => tab !== activeTab).map((tab) => (
        <div key={tab} hidden id={`payment-${tab}-panel`} role="tabpanel" aria-labelledby={`payment-${tab}-tab`} />
      ))}
      <section id={`payment-${activeTab}-panel`} role="tabpanel" aria-labelledby={`payment-${activeTab}-tab`}>
        {isLedger && data && <LedgerTotals totals={ledger.totals} formatAmount={formatAmount} />}

        {isLedger || isHistory ? (
          <DirectoryToolbar
            key={activeTab}
            id={`${activeTab}-search`}
            label={VIEW_LABEL[activeTab]}
            placeholder={isHistory ? "Search payments" : "Search tenant or room"}
            hint={isHistory ? "Search by tenant, room or receipt number." : "Search by tenant name or room number."}
            searchQuery={search}
            onSearchChange={(value) => {
              if (isHistory) { setHistorySearch(value); setPage(1); }
              else setLedgerSearch(value);
            }}
            changedSettings={changedSettings}
          >
            {propertySelect}
            {isLedger ? (
              <>
                <DirectorySelect label="Rent status" value={ledgerStatus} onChange={setLedgerStatus}>
                  <option value="all">All active</option>
                  <option value="due">Amount due</option>
                  <option value="partial">Partly paid</option>
                  <option value="paid">Fully paid</option>
                </DirectorySelect>
                <DirectorySelect label="Sort by" icon={ArrowUpDown} value={ledgerSort} onChange={setLedgerSort}>
                  {Object.entries(ledgerSorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </DirectorySelect>
              </>
            ) : (
              <>
                {dateSelect}
                <DirectorySelect label="Status" value={filterStatus} onChange={(value: typeof filterStatus) => {
                  setFilterStatus(value);
                  setPage(1);
                }}>
                  <option value="all">All statuses</option>
                  <option value="paid">Paid</option>
                  <option value="disputed">Disputed</option>
                </DirectorySelect>
                <DirectorySelect label="Sort by" icon={ArrowUpDown} value={sort.value} onChange={(value) => {
                  const selection = paymentSorts.find((item) => item.value === value);
                  if (selection) { setSort(selection); setPage(1); }
                }}>
                  {paymentSorts.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </DirectorySelect>
                {customDates}
              </>
            )}
          </DirectoryToolbar>
        ) : (
          <div className="directory-toolbar">
            <div className="directory-controls payment-summary-controls">
              {propertySelect}
              {dateSelect}
              {customDates}
            </div>
          </div>
        )}

        {(isHistory || hasActiveFilters) && (
          <div className="payment-results">
            <span role="status">
              {loading ? "Loading…" : readError ? "Could not load results" : isLedger
                ? `${ledger.count} matching ${ledger.count === 1 ? "tenant" : "tenants"}`
                : isHistory ? `${ranges} ${total === 1 ? "payment" : "payments"}` : propertyName}
            </span>
            {hasActiveFilters && (
              <button type="button" onClick={resetFilters} aria-label="Reset filters">
                <RotateCcw aria-hidden="true" /> Reset
              </button>
            )}
            {isHistory && (
              <button type="button" disabled={loading || !payments.length} onClick={() => setExportOpen(true)}>
                <Download aria-hidden="true" /> Export
              </button>
            )}
          </div>
        )}

        <div aria-busy={loading}>
          {loading ? (
            <PaymentsLedgerSkeleton />
          ) : readError ? (
            <div className="rounded-2xl border bg-card p-6 text-center">
              <p className="mb-3 text-sm text-muted-foreground">Your filters are still applied. Try loading the results again.</p>
              <Button type="button" variant="outline" onClick={() => refresh((current) => current + 1)}>Retry</Button>
            </div>
          ) : activeTab === "summary" ? (
            <PaymentsSummary summary={paymentSummary} formatAmount={formatAmount} />
          ) : (isLedger ? !ledger.count : !payments.length) ? (
            <div className="grid justify-items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center">
              <Receipt aria-hidden="true" className="size-5 text-muted-foreground" />
              <p className="text-sm font-medium">
                {isLedger ? (hasActiveFilters ? "No matching active tenants" : "No active tenants") : "No matching payments"}
              </p>
              {isHistory && period.preset !== "all" && <Button type="button" variant="outline" size="sm" onClick={() => changePeriod("all")}>Show all dates</Button>}
            </div>
          ) : isLedger ? (
            <PaymentsLedger ledger={ledger} formatAmount={formatAmount} />
          ) : (
            <PaymentsHistory payments={payments} sort={sort} formatAmount={formatAmount} formatDate={formatDateShort} billingPeriod={formatBillingPeriod} onDetails={openDetailModal} />
          )}
        </div>

        {isHistory && lastPage > 1 && (
          <nav aria-label={`${VIEW_LABEL[activeTab]} pages`} className="flex items-center justify-between gap-2 rounded-xl border bg-card p-2 sm:px-3">
            <Button type="button" variant="outline" className="h-11 px-3 aria-disabled:opacity-50" aria-disabled={loading || page <= 1} onClick={() => { if (!loading && page > 1) setPage(page - 1); }}>
              Previous
            </Button>
            <span className="text-center text-sm text-muted-foreground">Page {page} of {lastPage}</span>
            <Button type="button" variant="outline" className="h-11 px-3 aria-disabled:opacity-50" aria-disabled={loading || page >= lastPage} onClick={() => { if (!loading && page < lastPage) setPage(page + 1); }}>
              Next
            </Button>
          </nav>
        )}
      </section>

      <PaymentDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        busy={exporting}
        title="Export matching payments"
        description={`${total} matching payments · ${scopeLabel}`}
      >
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="h-11" disabled={exporting} onClick={downloadCsv}>
            <Download aria-hidden="true" /> Download CSV
          </Button>
          <Button type="button" variant="outline" className="h-11" disabled={exporting} onClick={downloadPdf}>
            <FileDown aria-hidden="true" /> Print or save PDF
          </Button>
        </div>
        <p role="status" className="mt-2 text-sm text-muted-foreground empty:hidden">{exporting ? "Preparing export…" : ""}</p>
      </PaymentDialog>

      <RecordPaymentModal
        open={recordOpen}
        onClose={closeRecordModal}
        tenants={tenants}
        tenantsLoading={tenantsLoading}
        onRecorded={() => refresh((current) => current + 1)}
      />

      <PaymentDialog
        open={selectedPayment !== null}
        onClose={() => setSelectedPayment(null)}
        busy={actionBusy}
        title={paymentAction === "edit" ? "Edit payment" : paymentAction === "delete" ? "Delete payment?" : "Payment details"}
        description={selectedPayment ? `${selectedPayment.tenant_name} · ${selectedPayment.hostel_name}${selectedPayment.room_number ? ` · Room ${selectedPayment.room_number}` : ""}` : undefined}
      >
        {selectedPayment && (
          paymentAction === "details" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/40 p-4">
                <p className="break-all text-2xl font-bold tabular-nums"><span className="sr-only">Amount: </span>{formatAmount(selectedPayment.amount)}</p>
                <PaymentStatusBadge status={selectedPayment.status} />
              </div>
              <dl className="my-5 grid grid-cols-2 gap-4 text-sm">
                {[
                  ["Payment date", formatDateShort(selectedPayment.paid_on)],
                  ["Billing period", formatBillingPeriod(selectedPayment)],
                  ["Method", selectedPayment.method ? METHOD_LABEL[selectedPayment.method] : "Not specified"],
                  ["Receipt", selectedPayment.receipt_number ?? "Not issued"],
                  ...(selectedPayment.notes ? [["Notes", selectedPayment.notes]] : []),
                ].map(([label, value]) => (
                  <div key={label} className={label === "Notes" ? "col-span-2" : "min-w-0"}>
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mr-auto size-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  aria-label="Delete payment"
                  title="Delete payment"
                  onClick={() => setPaymentAction("delete")}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
                {selectedPayment.receipt_number && (
                  <Button type="button" variant="outline" className="h-11" onClick={() => printInvoice(selectedPayment)}>
                    <FileDown aria-hidden="true" /> Invoice
                  </Button>
                )}
                <Button type="button" variant="outline" className="h-11" onClick={() => openEditModal(selectedPayment)}><Pencil aria-hidden="true" /> Edit</Button>
              </div>
            </>
          ) : paymentAction === "delete" ? (
            <>
              <p className="text-sm">Permanently delete this {formatAmount(selectedPayment.amount)} payment from {formatDateShort(selectedPayment.paid_on)}? This cannot be undone.</p>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" className="h-11" disabled={actionBusy} onClick={() => setPaymentAction("details")}>Cancel</Button>
                <Button type="button" variant="destructive" className="h-11" disabled={actionBusy} onClick={confirmDelete}>
                  {actionBusy ? "Deleting…" : "Delete payment"}
                </Button>
              </div>
            </>
          ) : (
            <form onSubmit={(event) => { event.preventDefault(); void handleEditSave(); }} className="space-y-4">
              <fieldset disabled={actionBusy} className="grid min-w-0 gap-3 sm:grid-cols-2">
                {([
                  ["amount", "Amount (₹)", "number"],
                  ["paid_on", "Payment date", "date"],
                  ["startDate", "Billing start", "date"],
                  ["endDate", "Billing end", "date"],
                ] as const).map(([field, label, type]) => (
                  <label key={field} className="grid min-w-0 gap-1.5 text-sm font-medium">
                    {label}
                    <Input type={type} min={type === "number" ? "0" : undefined} step={type === "number" ? "any" : undefined} required value={editDraft[field]} className="h-11 text-base sm:text-sm"
                      onChange={(event) => setEditDraft((draft) => ({ ...draft, [field]: event.target.value }))} />
                  </label>
                ))}
                <PaymentSelect label="Status" value={editDraft.status} onChange={(event) => setEditDraft((draft) => ({ ...draft, status: event.target.value as PaymentStatus }))}>
                  <option value="paid">Paid</option>
                  <option value="disputed">Disputed</option>
                </PaymentSelect>
                <PaymentSelect label="Method" value={editDraft.method} onChange={(event) => setEditDraft((draft) => ({ ...draft, method: event.target.value as EditDraft["method"] }))}>
                  <option value="">Not specified</option>
                  {Object.entries(METHOD_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </PaymentSelect>
                <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
                  Notes
                  <Input maxLength={1000} value={editDraft.notes} className="h-11 text-base sm:text-sm"
                    onChange={(event) => setEditDraft((draft) => ({ ...draft, notes: event.target.value }))} />
                </label>
              </fieldset>
              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                <Button type="button" variant="outline" className="h-11" disabled={actionBusy} onClick={() => setPaymentAction("details")}>Cancel</Button>
                <Button type="submit" className="h-11" disabled={actionBusy}>
                  {actionBusy && <Loader2 aria-hidden="true" className="animate-spin" />}
                  {actionBusy ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>
          )
        )}
      </PaymentDialog>
    </div>
  );
}
