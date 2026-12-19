"use client";

import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowRight, ChartColumn, ChartSpline, ChevronDown, X } from "lucide-react";
import { formatDateInIndia } from "../../lib/date";
import { daysBetween, intervalsFor, rangeLabel, type Interval } from "../../lib/reports/period";
import type { Overview } from "../../lib/reports/portfolio";
import { useReportFilters, type DetailSection } from "../../lib/reports/ReportFiltersContext";
import { activitySeries, chartScale } from "../../lib/reports/series";
import { count, EmptyChart, money, PanelTitle } from "./ReportParts";

const metrics = {
  income: { name: "Rent collected", color: "var(--rp-teal)" },
  paid: { name: "Paid expenses", color: "var(--rp-orange)" },
  net: { name: "Net cash", color: "var(--rp-blue)" },
  unpaid: { name: "Pending & disputed", color: "var(--rp-violet)" },
  moveIns: { name: "Move-ins", color: "var(--rp-teal)" },
  moveOuts: { name: "Move-outs", color: "var(--rp-violet)" },
  requests: { name: "Requests raised", color: "var(--rp-blue)" },
};
type Metric = keyof typeof metrics;
const charts = {
  cash: { title: "Cash flow", fields: ["income", "paid", "net"], currency: true },
  expenses: { title: "Expense trend", fields: ["paid", "unpaid"], currency: true },
  tenants: { title: "Move-ins & move-outs", fields: ["moveIns", "moveOuts"], currency: false },
  maintenance: { title: "Request volume", fields: ["requests"], currency: false },
} as const;
const intervalLabels = { day: "Daily", week: "Weekly", month: "Monthly" };
const seriesStatuses: Partial<Record<Metric, string>> = { paid: "paid", unpaid: "unpaid", moveIns: "move_in", moveOuts: "move_out" };

function axisValue(value: number, currency: boolean) {
  if (!currency) return count(value);
  const amount = Math.abs(value);
  const [factor, suffix] = amount >= 1e7 ? [1e7, "Cr"] : amount >= 1e5 ? [1e5, "L"]
    : amount >= 1e3 ? [1e3, "k"] : [1, ""];
  return money(value / Number(factor)) + suffix;
}

function linePath(values: number[], position: (value: number) => number) {
  const width = 100 / values.length;
  return values.map((value, index) => {
    const middle = (index + 0.5) * width;
    const top = position(value);
    if (!index) return `M ${middle} ${top}`;
    const boundary = index * width;
    return `C ${boundary} ${position(values[index - 1])} ${boundary} ${top} ${middle} ${top}`;
  }).join(" ");
}

export function ReportChart({ report, kind }: { report: Overview; kind: keyof typeof charts }) {
  const { filters, navigate } = useReportFilters();
  const { range, activity } = report;
  const id = useId();
  const choices = intervalsFor(range);
  const span = daysBetween(range.startDate, range.endDate) + 1;
  const [interval, setInterval] = useState<Interval>(() => span > 120 ? "month" : span > 35 ? "week" : "day");
  const [columns, setColumns] = useState(kind !== "cash");
  const [hidden, setHidden] = useState<Metric[]>(["net"]);
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const periods = useMemo(() => activitySeries(activity, range, interval), [activity, range, interval]);
  const chart = charts[kind];
  const fields: readonly Metric[] = chart.fields;
  const visible = fields.filter((key) => !hidden.includes(key));
  const format = chart.currency ? money : count;
  const values = visible.flatMap((key) => periods.map((period) => period[key]));
  const { ticks, position } = chartScale(values, chart.currency);
  const length = periods.length;
  const width = 100 / length;
  const bars = columns || length === 1;
  const barWidth = Math.min(5, width * 0.74 / visible.length);
  const active = pinned ?? hovered;
  const point = active === null ? null : periods[active];
  const center = ((active ?? 0) + 0.5) * width;
  const zero = position(0);
  const labels = Array.from({ length: Math.min(7, length) }, (_, index) => Math.round(index * (length - 1) / Math.max(1, Math.min(6, length - 1))));

  function pointerIndex(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(length - 1, Math.floor((event.clientX - rect.left) / rect.width * length)));
  }
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const index = active ?? 0;
    const actions: Record<string, number | null> = {
      ArrowRight: Math.min(length - 1, index + 1), ArrowUp: Math.min(length - 1, index + 1),
      ArrowLeft: Math.max(0, index - 1), ArrowDown: Math.max(0, index - 1),
      Home: 0, End: length - 1, Escape: null, Enter: index, " ": index,
    };
    if (!(event.key in actions)) return;
    event.preventDefault();
    setHovered(null);
    setPinned(actions[event.key]);
  }
  function drillDown(section: DetailSection, status = "") {
    if (pinned === null) return;
    const { startDate, endDate } = periods[pinned];
    navigate({ section, startDate, endDate, status }, "records");
  }

  return (
    <section className="report-panel report-chart" aria-label={chart.title}>
      <PanelTitle title={chart.title} actions={
        <div className="report-chart-options">
          {length > 1 && <button onClick={() => setColumns(!columns)} type="button"
            aria-label={bars ? "Switch to line chart" : "Switch to bar chart"} title={bars ? "Line chart" : "Bar chart"}>
            {bars ? <ChartSpline /> : <ChartColumn />}
          </button>}
          {choices.length > 1 && <label>
            <select aria-label="Chart interval" value={interval} onChange={(event) => {
              setHovered(null); setPinned(null); setInterval(event.target.value as Interval);
            }}>
              {choices.map((key) => <option key={key} value={key}>{intervalLabels[key]}</option>)}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>}
        </div>
      } />
      <div className="report-legend" role="group" aria-label="Chart series">
        {fields.map((key) => (
          <button key={key} type="button" aria-pressed={!hidden.includes(key)}
            disabled={visible.length === 1 && visible.includes(key)}
            onClick={() => setHidden(hidden.includes(key) ? hidden.filter((field) => field !== key) : [...hidden, key])}>
            <i style={{ background: metrics[key].color }} />{metrics[key].name}
          </button>
        ))}
      </div>
      {!values.some(Boolean) ? <EmptyChart>No activity for the visible series in this period.</EmptyChart> : (
        <>
          <div className="report-plot" data-money={chart.currency}>
            {ticks.map((value) => (
              <div key={value} className="report-tick" data-zero={value === 0} style={{ top: `${position(value)}%` }}>
                <span>{axisValue(value, chart.currency)}</span>
              </div>
            ))}
            <svg aria-hidden="true" className="report-graph" viewBox="0 0 100 100" preserveAspectRatio="none">
              {visible.map((key, order) => {
                const color = metrics[key].color;
                const path = linePath(periods.map((period) => period[key]), position);
                const gradient = `${id}-${key}`;
                if (bars) return <g key={key} fill={color}>
                  {periods.map((period, index) => {
                    const top = position(period[key]);
                    return <rect key={period.startDate} x={(index + 0.5) * width + (order - visible.length / 2) * barWidth}
                      y={Math.min(zero, top)} width={barWidth * 0.88} height={Math.abs(top - zero)}
                      opacity={active === null || active === index ? 1 : 0.6} rx={Math.min(barWidth * 0.18, 0.48)} />;
                  })}
                </g>;
                return <g key={key}>
                  <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={color} stopOpacity="0.015" />
                  </linearGradient></defs>
                  <path d={`${path} L ${100 - width / 2} ${zero} L ${width / 2} ${zero} Z`} fill={`url(#${gradient})`} />
                  <path d={path} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </g>;
              })}
            </svg>
            {labels.map((index) => <span key={index} className="report-axis-label" style={{ left: `${(index + 0.5) * width}%` }}>
              {formatDateInIndia(periods[index].startDate, interval === "month" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" })}
            </span>)}
            <div className="report-hit-area" tabIndex={0} role="slider" aria-label={`${chart.title}, select a period`}
              aria-valuemin={1} aria-valuemax={length} aria-valuenow={(active ?? 0) + 1}
              aria-valuetext={[rangeLabel(point ?? periods[0]), ...visible.map((key) => `${metrics[key].name}: ${format((point ?? periods[0])[key])}`)].join(", ")}
              onFocus={(event) => { if (event.currentTarget.matches(":focus-visible") && active === null) setHovered(0); }}
              onBlur={() => setHovered(null)} onKeyDown={onKey}
              onPointerMove={(event) => { if (event.pointerType !== "touch") setHovered(pointerIndex(event)); }}
              onPointerLeave={() => setHovered(null)} onPointerUp={(event) => {
                if (event.button !== 0) return;
                const next = pointerIndex(event);
                setHovered(null); setPinned(next === pinned ? null : next);
              }} />
            {point && <>
              <div className="report-cursor" style={{ left: `${center}%` }}>
                {!bars && visible.map((key) => <i key={key} style={{ background: metrics[key].color, top: `${position(point[key])}%` }} />)}
              </div>
              <div className="report-tooltip" aria-hidden="true" style={{ left: `${center}%` }} data-side={center < 50 ? "right" : "left"}>
                <strong>{rangeLabel(point)}</strong>
                {visible.map((key) => <div key={key}>
                  <i style={{ background: metrics[key].color }} />{metrics[key].name}<b>{format(point[key])}</b>
                </div>)}
              </div>
            </>}
          </div>
          <div className="report-chart-footer">
            {pinned !== null ? <>
              {kind === "cash" ? <>
                <span>{rangeLabel(periods[pinned])}</span>
                <div className="flex items-center gap-3">
                  {(visible.includes("income") || visible.includes("net")) &&
                    <button className="report-link" onClick={() => drillDown("financial", "paid")}>Rent<ArrowRight /></button>}
                  {(visible.includes("paid") || visible.includes("net")) &&
                    <button className="report-link" onClick={() => drillDown("expenses", "paid")}>Expenses<ArrowRight /></button>}
                </div>
              </> : <button className="report-link" onClick={() => drillDown(kind, visible.length === 1 ? seriesStatuses[visible[0]] : "")}>
                Explore {rangeLabel(periods[pinned])}<ArrowRight />
              </button>}
              <button className="p-1" aria-label="Clear chart selection" onClick={() => setPinned(null)}><X className="size-4" /></button>
            </> : <>
              <span>Select a {interval} to explore</span>
              {filters.section === "overview" && <button className="report-link" onClick={() => navigate({ section: "financial" })}>Rent payments<ArrowRight /></button>}
            </>}
          </div>
        </>
      )}
    </section>
  );
}
