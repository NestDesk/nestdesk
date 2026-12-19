"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { toIndianDateString } from "../date";
import { reportRange, validReportRange, type ReportRange } from "./period";

const sections = ["overview", "balance-sheet", "financial", "expenses", "occupancy", "tenants", "defaulters", "maintenance"] as const;
export type Section = typeof sections[number];
export type DetailSection = Exclude<Section, "overview" | "balance-sheet">;
export type Filters = ReportRange & { section: Section; hostelIds: string[]; status: string; group: string };
export type Navigate = (changes: Partial<Filters>, target?: "top" | "records" | "stay") => void;

function scopeQuery(filters: Filters) {
  const params = new URLSearchParams({ startDate: filters.startDate, endDate: filters.endDate });
  if (filters.hostelIds.length) params.set("hostelIds", filters.hostelIds.join(","));
  return params.toString();
}

function reportPath(filters: Filters) {
  const params = new URLSearchParams(scopeQuery(filters));
  if (filters.section !== "overview") params.set("section", filters.section);
  if (filters.status) params.set("status", filters.status);
  if (filters.group) params.set("group", filters.group);
  return `/reports?${params}`;
}

function reveal(element: HTMLElement | null) {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "start" });
}

const ReportFiltersContext = createContext<{
  filters: Filters; navigate: Navigate; reset: () => void; today: string;
  query: string; path: string; invalid: boolean;
  recordRevision: number; recordsReady: (element: HTMLDivElement | null) => void;
} | null>(null);

export function ReportFiltersProvider({ children }: { children: ReactNode }) {
  const params = useSearchParams();
  const pendingDrill = useRef("");
  const [recordRevision, setRecordRevision] = useState(0);
  const today = toIndianDateString();
  const defaults: Filters = {
    ...reportRange({}, today), section: "overview", hostelIds: [], status: "", group: "",
  };
  const filters: Filters = {
    ...reportRange({ startDate: params.get("startDate") ?? undefined, endDate: params.get("endDate") ?? undefined }, today),
    hostelIds: [...new Set(params.get("hostelIds")?.split(","))],
    section: sections.find((section) => section === params.get("section")) ?? "overview",
    status: params.get("status") ?? "",
    group: params.get("group") ?? "",
  };
  const path = reportPath(filters);

  const navigate: Navigate = (changes, target = "top") => {
    const drill = target === "records" && Object.keys(changes).length > 0;
    const resetRows = drill || changes.section || changes.hostelIds || changes.startDate || changes.endDate;
    const next = { ...filters, ...(resetRows ? { status: "", group: "" } : {}), ...changes };
    const nextPath = reportPath(next);
    pendingDrill.current = drill ? nextPath : "";
    if (nextPath !== path) window.history.pushState(null, "", nextPath);
    if (drill) setRecordRevision((revision) => revision + 1);
    else if (target !== "stay") requestAnimationFrame(() => {
      reveal(document.getElementById(target === "records" ? "report-records" : "reports-start"));
    });
  };

  function recordsReady(element: HTMLDivElement | null) {
    if (!element || pendingDrill.current !== path) return;
    pendingDrill.current = "";
    reveal(element);
  }

  return (
    <ReportFiltersContext.Provider value={{
      filters, today, navigate, reset: () => navigate({ ...defaults, section: filters.section }),
      query: scopeQuery(filters), path, invalid: !validReportRange(filters), recordRevision, recordsReady,
    }}>
      {children}
    </ReportFiltersContext.Provider>
  );
}

export function useReportFilters() {
  const context = useContext(ReportFiltersContext);
  if (!context) throw new Error("Report filters are not available outside reports.");
  return context;
}

export function useReportData<Data>(url: string | null) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ url: string; revision: number; data?: Data; error?: string }>();
  useEffect(() => {
    if (!url) return;
    const abort = new AbortController();
    const requestUrl = url;
    async function load() {
      try {
        const response = await fetch(requestUrl, { cache: "no-store", signal: abort.signal });
        const payload = await response.json();
        if (abort.signal.aborted) return;
        if (!response.ok || !payload.data) {
          setResult({ url: requestUrl, revision, error: payload.error || "Could not load this report." });
          return;
        }
        setResult({ url: requestUrl, revision, data: payload.data });
      } catch {
        if (!abort.signal.aborted) setResult({ url: requestUrl, revision, error: "Could not load this report. Check your connection and try again." });
      }
    }
    void load();
    return () => abort.abort();
  }, [url, revision]);
  const current = result?.url === url && result.revision === revision ? result : null;
  return { data: current?.data, error: current?.error, previous: result?.data, retry: () => setRevision((value) => value + 1) };
}
