"use client";

import { Suspense } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { BalanceSheetView } from "../../../components/reports/BalanceSheet";
import { ReportError } from "../../../components/reports/ReportParts";
import { ReportSections } from "../../../components/reports/ReportSections";
import { ReportToolbar } from "../../../components/reports/ReportToolbar";
import { Button } from "../../../components/ui/button";
import { Skeleton } from "../../../components/ui/skeleton";
import { ReportFiltersProvider, useReportData, useReportFilters } from "../../../lib/reports/ReportFiltersContext";
import type { BalanceSheet } from "../../../lib/reports/balanceSheet";
import type { Overview } from "../../../lib/reports/portfolio";
import "./reports.css";

function LoadingReport() {
  return (
    <div role="status" aria-label="Loading report" className="report-sections">
      <div className="report-stats">{[1, 2, 3, 4].map((key) => <Skeleton key={key} className="h-32 rounded-2xl" />)}</div>
      <div className="report-charts"><Skeleton className="h-80 rounded-2xl" /><Skeleton className="h-80 rounded-2xl" /></div>
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}

function ReportsWorkspace() {
  const { filters, invalid, query, reset } = useReportFilters();
  const endpoint = filters.section === "balance-sheet" ? "balance-sheet" : "overview";
  const { data, error, previous, retry } = useReportData<Overview | BalanceSheet>(invalid ? null : `/api/reports/${endpoint}?${query}`);
  return (
    <div className="owner-reports" id="reports-start" tabIndex={-1}>
      <ReportToolbar report={data} properties={previous?.properties ?? []} />
      {invalid ? <ReportError message="Choose a valid date range of up to 10 years." reset={reset} />
        : error ? <ReportError message={error} retry={retry} reset={reset} />
        : !data ? endpoint === "balance-sheet"
          ? <div role="status" aria-label="Loading balance sheet"><Skeleton className="h-[32rem] rounded-2xl" /></div>
          : <LoadingReport />
        : !data.properties.length ? (
          <section className="report-panel grid justify-items-center gap-3 px-5 py-16 text-center">
            <Building2 aria-hidden="true" className="size-8 text-primary" />
            <h3 className="font-semibold">Add your first property to start reporting</h3>
            <p className="text-sm text-muted-foreground">Rent, costs and occupancy will appear here as you record activity.</p>
            <Button size="sm" asChild><Link href="/hostels/new">Add property</Link></Button>
          </section>
        ) : "lines" in data ? <BalanceSheetView key={query} sheet={data} />
        : <ReportSections key={`${query}-${filters.section}`} report={data} />}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<LoadingReport />}>
      <ReportFiltersProvider><ReportsWorkspace /></ReportFiltersProvider>
    </Suspense>
  );
}
