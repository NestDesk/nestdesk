"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, Building2, CalendarDays, Check, ChevronDown, Download, Link2, RotateCcw, Search, Wallet, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { formatDateInIndia } from "../../lib/date";
import type { BalanceSheet } from "../../lib/reports/balanceSheet";
import { exportToCSV } from "../../lib/reports/exportUtils";
import { rangeLabel, reportPresets, reportRange, validReportRange, type ReportRange } from "../../lib/reports/period";
import { addMoney, type Overview } from "../../lib/reports/portfolio";
import { useReportFilters, type DetailSection } from "../../lib/reports/ReportFiltersContext";
import type { Property } from "../../lib/reports/scope";
import { activitySeries } from "../../lib/reports/series";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "../ui/popover";
import { BalanceSheetExport } from "./BalanceSheet";
import { occupancy, sections } from "./ReportParts";

function PeriodPicker() {
  const { filters, navigate, today, invalid } = useReportFilters();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ReportRange>(filters);
  const presets = reportPresets(today);
  const valid = validReportRange(draft);
  function apply({ startDate, endDate }: ReportRange) {
    setOpen(false);
    navigate({ startDate, endDate });
  }
  return (
    <Popover open={open} onOpenChange={(next) => {
      if (next) setDraft(invalid ? presets[0] : filters);
      setOpen(next);
    }}>
      <PopoverTrigger asChild>
        <Button className="report-period" variant="outline" size="sm">
          <CalendarDays aria-hidden="true" /><span className="sr-only">Date range: </span>
          {invalid ? "Select dates" : rangeLabel(filters)}<ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(23rem,calc(100vw-1.5rem))] space-y-3 p-4" aria-label="Reporting period">
        <h3 className="text-sm font-semibold">Reporting period</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {presets.map((period) => (
            <Button key={period.label} type="button" variant="outline" size="sm"
              aria-pressed={period.startDate === filters.startDate && period.endDate === filters.endDate}
              className="justify-start border-border shadow-none aria-pressed:border-primary/50 aria-pressed:bg-accent aria-pressed:text-primary"
              onClick={() => apply(period)}>{period.label}</Button>
          ))}
        </div>
        <form className="grid gap-3 border-t pt-3" onSubmit={(event) => { event.preventDefault(); if (valid) apply(draft); }}>
          <div className="grid grid-cols-2 gap-2 text-xs font-medium">
            <label className="grid min-w-0 gap-1.5">From
              <Input type="date" required className="h-10 px-2" value={draft.startDate}
                onChange={(event) => setDraft({ ...draft, startDate: event.target.value })} />
            </label>
            <label className="grid min-w-0 gap-1.5">To
              <Input type="date" required className="h-10 px-2" value={draft.endDate} min={draft.startDate}
                onChange={(event) => setDraft({ ...draft, endDate: event.target.value })} />
            </label>
          </div>
          {!valid && <p className="text-xs text-destructive" role="alert">{draft.startDate > draft.endDate
            ? "The end date must be on or after the start date." : "Select two valid dates, up to 10 years apart."}</p>}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">Inclusive · IST</span>
            <PopoverClose asChild><Button type="button" size="sm" className="ml-auto" variant="ghost">Cancel</Button></PopoverClose>
            <Button size="sm" disabled={!valid}>Apply dates</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

function PropertyPicker({ properties }: { properties: Property[] }) {
  const { filters, navigate } = useReportFilters();
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const selected = properties.filter(({ id }) => !filters.hostelIds.length || filters.hostelIds.includes(id));
  const title = selected.length === 1 ? selected[0].name
    : filters.hostelIds.length ? `${filters.hostelIds.length} selected` : "All properties";
  const matching = properties.filter((property) =>
    [property.name, property.city, property.property_code].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  if (properties.length === 1) {
    return <div className="report-property-name"><Building2 /><span>{title}</span></div>;
  }
  return (
    <Popover open={open} onOpenChange={(next) => {
      if (next) { setIds(selected.map(({ id }) => id)); setSearch(""); }
      setOpen(next);
    }}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" className="report-property" disabled={!properties.length}>
          <Building2 aria-hidden="true" /><span className="truncate">{title}</span><ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label="Filter properties" align="start" className="w-[min(21rem,calc(100vw-1.5rem))] space-y-2">
        <div className="flex items-center justify-between gap-2 px-1 text-xs">
          <h3 className="text-sm font-semibold">Properties</h3>
          <button type="button" className="ml-auto py-1 font-medium text-primary" onClick={() => setIds(properties.map(({ id }) => id))}>Select all</button>
          <button type="button" className="py-1 text-muted-foreground" onClick={() => setIds([])}>Clear</button>
        </div>
        {properties.length > 5 && <div className="relative">
          <Search className="absolute left-2.5 top-3 size-4 text-muted-foreground" />
          <Input type="search" aria-label="Search properties" placeholder="Name, city or code" className="h-10 pl-8"
            value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>}
        <div className="max-h-64 space-y-0.5 overflow-y-auto">
          {matching.map((property) => (
            <div key={property.id} className="group flex items-center gap-2 rounded-lg px-2 hover:bg-muted has-[:checked]:bg-accent/65">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-2">
                <input type="checkbox" className="size-4 shrink-0" checked={ids.includes(property.id)}
                  onChange={(event) => setIds(event.target.checked ? [...ids, property.id] : ids.filter((id) => id !== property.id))} />
                <span className="min-w-0 text-[13px] font-medium">
                  <span className="block break-words">{property.name}</span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    {[property.city, property.property_code, !property.is_active && "Inactive"].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </label>
              <button className="py-2 text-xs font-medium text-primary" aria-label={`Only ${property.name}`} onClick={() => setIds([property.id])}>Only</button>
            </div>
          ))}
          {!matching.length && <p className="py-5 text-center text-sm text-muted-foreground">No matching properties.</p>}
        </div>
        <div className="flex items-center justify-between gap-2 border-t pt-2.5">
          <span className="text-xs text-muted-foreground" aria-live="polite">{ids.length} of {properties.length} selected</span>
          <Button size="sm" disabled={!ids.length} onClick={() => {
            setOpen(false);
            navigate({ hostelIds: ids.length === properties.length ? [] : ids });
          }}><Check />Apply</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ExportMenu({ report }: { report: Overview }) {
  const { startDate, endDate } = report.range;
  const dates = `${startDate}_${endDate}.csv`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" aria-label="Export report"><Download /><span>Export</span></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => exportToCSV(report.performance.map((row) => ({
          Property: row.name, City: row.city, Code: row.property_code, From: startDate, To: endDate,
          "Collected (INR)": row.income, "Paid expenses (INR)": row.paid, "Net cash (INR)": addMoney(row.income, -row.paid),
          "Move-ins": row.moveIns, "Move-outs": row.moveOuts, "Requests raised": row.requests, "Still open": row.open,
          "Snapshot date": report.today, "Outstanding rent (INR)": row.outstanding, "Tenants owing": row.tenantsOwing,
          Occupancy: occupancy(row), Beds: row.totalBeds, Occupied: row.occupiedBeds, Available: row.availableBeds, Blocked: row.blockedBeds,
        })), `property-summary-${dates}`)}>Property summary · CSV</DropdownMenuItem>
        <DropdownMenuItem disabled={!report.activity.length} onSelect={() => exportToCSV(activitySeries(report.activity, report.range, "day").map((row) => ({
          Date: row.startDate, "Collected (INR)": row.income, "Paid expenses (INR)": row.paid,
          "Net cash (INR)": row.net, "Unpaid expenses (INR)": row.unpaid,
          "Move-ins": row.moveIns, "Move-outs": row.moveOuts, "Requests raised": row.requests,
        })), `daily-activity-${dates}`)}>Daily activity · CSV</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ReportGroup({ label, icon: Icon, views }: { label: string; icon: LucideIcon; views: DetailSection[] }) {
  const { filters, navigate } = useReportFilters();
  const active = views.some((key) => key === filters.section);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-current={active ? "page" : undefined}>
          <Icon aria-hidden="true" />{label}<ChevronDown className="report-caret" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-48">
        {views.map((key) => {
          const { icon: ViewIcon, label: name } = sections[key];
          return <DropdownMenuItem key={key} onSelect={() => navigate({ section: key })}>
            <ViewIcon className="size-4 text-muted-foreground" />{name}
            {filters.section === key && <Check className="ml-auto size-4 text-primary" />}
          </DropdownMenuItem>;
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ReportToolbar({ report, properties }: { report?: Overview | BalanceSheet; properties: Property[] }) {
  const { filters, navigate, reset, path, today } = useReportFilters();
  const { section } = filters;
  const navigation = useRef<HTMLDivElement>(null);
  const snapshot = section === "occupancy" || section === "defaulters";
  const showReset = filters.hostelIds.length > 0 || (!snapshot && (
    filters.startDate !== reportRange({}, today).startDate || filters.endDate !== today));
  const overview = report && "performance" in report ? report : undefined;
  const title = section === "overview" && overview?.performance.length === 1 ? "Property overview" : sections[section].title;
  useEffect(() => {
    const bar = navigation.current;
    const current = bar?.querySelector<HTMLElement>("[aria-current]");
    if (!bar || !current) return;
    const observer = new ResizeObserver(() => {
      bar.scrollLeft = current.offsetLeft - (bar.clientWidth - current.clientWidth) / 2;
    });
    observer.observe(bar);
    return () => observer.disconnect();
  }, [section]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      toast.success("Report link copied");
    } catch {
      toast.error("Could not copy the report link.");
    }
  }
  return (
    <>
      <header className="report-header">
        <div className="report-heading">
          <h2>{title}</h2>
          {section === "balance-sheet" ? <p>Estimated operating balances{report && ` as of ${formatDateInIndia(report.range.endDate)}`}</p>
            : overview && <p>{snapshot ? "Current snapshot · Independent of the date range"
            : section === "maintenance" ? "Requests raised in the period, with their current status"
            : section === "tenants" ? "Arrivals and departures during the selected period"
            : section === "financial" ? "Payments by date received and collection method"
            : `Compared with ${rangeLabel(overview.comparison)}`}</p>}
        </div>
        <div className="report-actions">
          {showReset && <Button variant="ghost" size="icon" className="report-reset" onClick={reset} title="Reset all filters" aria-label="Reset all filters"><RotateCcw /></Button>}
          <Button size="icon" variant="outline" title="Copy report link" aria-label="Copy report link" onClick={copyLink}><Link2 /></Button>
          {report && "lines" in report && report.selected.length > 0 && <BalanceSheetExport sheet={report} />}
          {overview?.performance.length ? section === "overview" ? <ExportMenu report={overview} />
            : <Button size="sm" onClick={() => navigate({}, "records")} aria-label="View records"><ArrowDown /><span>Records</span></Button> : null}
        </div>
        <div className="report-filters">
          <PropertyPicker properties={properties} />
          {snapshot ? <span className="report-snapshot"><CalendarDays />Today · {formatDateInIndia(overview?.today ?? today)}</span> : <PeriodPicker />}
        </div>
      </header>
      <div className="report-nav" ref={navigation} role="group" aria-label="Report sections">
        {(["overview", "balance-sheet"] as const).map((key) => {
          const { label, icon: Icon } = sections[key];
          return (
            <button key={key} type="button" aria-current={key === section ? "page" : undefined} onClick={() => navigate({ section: key })}>
              <Icon aria-hidden="true" />{label}
            </button>
          );
        })}
        <ReportGroup label="Finance" icon={Wallet} views={["financial", "expenses", "defaulters"]} />
        <ReportGroup label="Operations" icon={Building2} views={["occupancy", "tenants", "maintenance"]} />
      </div>
    </>
  );
}
