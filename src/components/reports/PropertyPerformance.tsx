import { ArrowRight, Building2, Layers3 } from "lucide-react";
import { useMemo } from "react";
import { addMoney, type FloorPerformance, type Overview, type PropertyPerformance } from "../../lib/reports/portfolio";
import { useReportFilters, type DetailSection } from "../../lib/reports/ReportFiltersContext";
import type { Capacity } from "../../lib/reports/residents";
import { count, money, occupancy, percent } from "./ReportParts";
import { ReportTable, type Column } from "./ReportTable";

function rate(row: Capacity) {
  return row.totalBeds ? percent(row.occupiedBeds, row.totalBeds) : -1;
}

function BedRate(row: Capacity) {
  return <span className="report-bed-rate">
    <span>{occupancy(row)}</span>
    {row.totalBeds > 0 && <span className="report-track"><span style={{ width: occupancy(row) }} /></span>}
  </span>;
}

export function PropertyPerformanceTable({ report }: { report: Overview }) {
  const { navigate } = useReportFilters();
  function recordsLink(row: PropertyPerformance, metric: string, value: string, section: DetailSection, status = "") {
    return <button className="report-record-link" aria-label={`${metric} for ${row.name}: ${value}`}
      onClick={() => navigate({ hostelIds: [row.id], section, status }, "records")}>{value}</button>;
  }

  const properties = useMemo(() => report.performance.map((row) => ({
    ...row, net: addMoney(row.income, -row.paid), rate: rate(row),
  })), [report]);
  const floors = useMemo(() => report.floors.map((row) => ({ ...row, rate: rate(row) })), [report]);

  if (properties.length === 1) {
    const columns: Column<FloorPerformance & { rate: number }>[] = [
      { key: "name", title: "Floor", render: (row) => (
        <button className="report-drill" onClick={() => navigate({ section: "occupancy", group: row.id }, "records")}>
          <Layers3 />{row.name}<ArrowRight />
        </button>
      ) },
      { key: "totalRooms", title: "Rooms", numeric: true },
      { key: "totalBeds", title: "Beds", numeric: true },
      { key: "occupiedBeds", title: "Occupied", numeric: true },
      { key: "availableBeds", title: "Available", numeric: true },
      { key: "blockedBeds", title: "In maintenance", numeric: true },
      { key: "rate", title: "Occupancy", numeric: true, render: BedRate, exportValue: occupancy },
    ];
    return <ReportTable title="Floor occupancy" description="Today · Select a floor to see its rooms. Inactive rooms don’t count towards beds."
      fileName={`floor-occupancy-${report.today}.csv`} rows={floors} columns={columns} empty="No rooms have been set up for this property." />;
  }
  const columns: Column<PropertyPerformance & { net: number; rate: number }>[] = [
    { key: "name", title: "Property", render: (row) => (
      <button className="report-drill" onClick={() => navigate({ hostelIds: [row.id] })}>
        <Building2 /><span>{row.name}<small>{[row.city, row.property_code, !row.is_active && "Inactive"].filter(Boolean).join(" · ")}</small></span><ArrowRight />
      </button>
    ) },
    { key: "income", title: "Rent collected", numeric: true,
      render: (row) => recordsLink(row, "Rent collected", money(row.income), "financial", "paid") },
    { key: "paid", title: "Paid expenses", numeric: true,
      render: (row) => recordsLink(row, "Paid expenses", money(row.paid), "expenses", "paid") },
    { key: "net", title: "Net cash", numeric: true, render: (row) => (
      <strong className={row.net < 0 ? "text-destructive" : "text-primary"}>{money(row.net)}</strong>
    ) },
    { key: "rate", title: "Occupancy", numeric: true, render: BedRate },
    { key: "outstanding", title: "Rent dues", numeric: true,
      render: (row) => recordsLink(row, "Rent dues", money(row.outstanding), "defaulters") },
    { key: "open", title: "Open requests", numeric: true,
      render: (row) => recordsLink(row, "Open requests", count(row.open), "maintenance", "unresolved") },
  ];
  return <ReportTable title="Property comparison" description="Select a property for floors or an underlined total for records. Occupancy and rent dues are current."
    columns={columns} rows={properties} sortBy="net" empty="No properties to compare." />;
}
