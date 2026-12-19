"use client";

import { useState } from "react";
import { ArrowRight, BedDouble, ChevronRight } from "lucide-react";
import { formatDateInIndia } from "../../lib/date";
import type { Breakdown, Overview } from "../../lib/reports/portfolio";
import { useReportFilters } from "../../lib/reports/ReportFiltersContext";
import { count, EmptyChart, groupLabel, money, occupancy, PanelTitle, percent, quantity } from "./ReportParts";

const colors = ["teal", "blue", "orange", "violet", "rose"];

export function BreakdownPanel({ title, description, items, unit, selected, onSelect, currency = false }: {
  title: string;
  description: string;
  items: (Breakdown & { label?: string })[];
  unit: string;
  selected?: string;
  onSelect: (key: string) => void;
  currency?: boolean;
}) {
  const { filters } = useReportFilters();
  const total = items.reduce((sum, row) => sum + row.value, 0);
  const format = currency ? money : count;
  const [byCount, setByCount] = useState(false);
  const countTotal = items.reduce((sum, row) => sum + row.count, 0);
  return (
    <section className="report-panel report-breakdown">
      <PanelTitle title={title} description={description} actions={currency && countTotal > 0 && (
        <div className="report-segment" role="group" aria-label={`Measure for ${title}`}>
          <button aria-pressed={!byCount} onClick={() => setByCount(false)} aria-label="By amount">₹</button>
          <button aria-pressed={byCount} onClick={() => setByCount(true)} aria-label="By count">#</button>
        </div>
      )} />
      {!countTotal ? <EmptyChart>No {unit}s to break down.</EmptyChart> : (
        <div className="report-breakdown-list">
          {items.map((item, index) => {
            const share = byCount ? percent(item.count, countTotal) : percent(item.value, total);
            return (
              <button key={item.key} className="report-bar" type="button" disabled={!item.count}
                aria-pressed={selected === item.key} onClick={() => onSelect(selected === item.key ? "" : item.key)}>
                <span className="report-bar-name">{item.label ?? groupLabel(filters.section, item.key)}</span>
                <strong>{byCount ? quantity(item.count, unit) : format(item.value)}</strong>
                <span className="report-track"><span style={{ width: `${share}%`, background: `var(--rp-${colors[index % colors.length]})` }} /></span>
                <span className="report-bar-share">{share}%</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function BedMix({ report }: { report: Overview }) {
  const { navigate } = useReportFilters();
  const [active, setActive] = useState<string | null>(null);
  const { totals, today } = report;
  const beds = totals.totalBeds;
  const parts = [
    { id: "occupied", label: "Occupied", value: totals.occupiedBeds, color: "var(--rp-teal)" },
    { id: "available", label: "Available", value: totals.availableBeds, color: "var(--rp-blue)" },
    { id: "blocked", label: "In maintenance", value: totals.blockedBeds, color: "var(--rp-orange)" },
  ];
  const picked = parts.find((part) => part.id === active);
  function showRooms(status = "") {
    navigate({ section: "occupancy", status }, status ? "records" : "top");
  }
  return (
    <section className="report-panel report-bed-mix">
      <PanelTitle title="Bed occupancy" actions={<span className="report-today" title={formatDateInIndia(today)}>Today</span>} />
      {!beds ? <EmptyChart icon={BedDouble}>No beds in active rooms.</EmptyChart> : <>
        <div className="report-ring-layout">
          <div className="report-ring">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              {parts.map(({ id, value, color }, index) => {
                const size = value / beds * 100;
                if (!size) return null;
                const before = parts.slice(0, index).reduce((sum, entry) => sum + entry.value, 0) / beds * 100;
                const gap = size === 100 ? 0 : Math.min(size / 3, 0.7);
                return <circle key={id} cx="60" cy="60" r="51" pathLength="100" fill="none" stroke={color}
                  opacity={!active || active === id ? 1 : 0.45} strokeWidth={active === id ? 15 : 12}
                  strokeDasharray={`${size - gap} 100`} strokeDashoffset={-(before + gap / 2)} transform="rotate(-90 60 60)"
                  onPointerEnter={() => setActive(id)} onPointerLeave={() => setActive(null)} onClick={() => showRooms(id)} />;
              })}
            </svg>
            <div>
              <strong>{picked ? `${percent(picked.value, beds)}%` : occupancy(totals)}</strong>
              <span>{picked?.label ?? "Occupied"}</span>
            </div>
          </div>
          <div className="report-bed-list">
            {parts.map(({ id, label, value, color }) => (
              <button key={id} disabled={!value} onFocus={() => setActive(id)} onBlur={() => setActive(null)}
                onPointerEnter={() => setActive(id)} onPointerLeave={() => setActive(null)}
                onClick={() => showRooms(id)}>
                <i style={{ background: color }} />{label}<strong>{count(value)}</strong><ChevronRight />
              </button>
            ))}
          </div>
        </div>
        <div className="report-chart-footer">
          <span>{quantity(beds, "bed")} · {quantity(totals.totalRooms - totals.inactiveRooms, "active room")}</span>
          <button className="report-link" onClick={() => showRooms()}>View rooms<ArrowRight /></button>
        </div>
      </>}
    </section>
  );
}
