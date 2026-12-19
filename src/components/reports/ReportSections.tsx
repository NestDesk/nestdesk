import {
  ArrowLeftRight, BedDouble, CalendarClock, CheckCheck, CircleAlert, Clock3, DoorOpen, HandCoins,
  IndianRupee, LogIn, LogOut, ReceiptText, TrendingUp, Users, Wrench,
} from "lucide-react";
import { addMoney, type Overview } from "../../lib/reports/portfolio";
import { useReportFilters, type Navigate, type Section } from "../../lib/reports/ReportFiltersContext";
import { BedMix, BreakdownPanel } from "./Breakdowns";
import { Insights } from "./Insights";
import { PropertyPerformanceTable } from "./PropertyPerformance";
import { ReportChart } from "./ReportChart";
import { Change, count, Metrics, money, occupancy, percent, quantity, type MetricProps } from "./ReportParts";
import { ReportRecords } from "./ReportRecords";

function metricsFor(section: Exclude<Section, "balance-sheet">, report: Overview, navigate: Navigate): MetricProps[] {
  const { totals, previous, expenses, dues, residents, maintenance } = report;
  const records = (status = "", group = "") => () => navigate({ status, group }, "records");
  const net = addMoney(totals.income, -totals.paid);
  const movement = totals.moveIns - totals.moveOuts;
  const older = addMoney(dues.totalOverdue, -dues.bucket30);
  switch (section) {
    case "financial":
      return [];
    case "overview":
      return [
        { title: "Rent collected", icon: HandCoins, value: money(totals.income),
          detail: <Change value={totals.income} before={previous.income} />,
          onClick: () => navigate({ section: "financial", status: "paid" }) },
        { title: "Paid expenses", icon: ReceiptText, color: "orange", value: money(totals.paid),
          detail: <Change value={totals.paid} before={previous.paid} expense />,
          onClick: () => navigate({ section: "expenses", status: "paid" }) },
        { title: "Net cash flow", icon: TrendingUp, color: "blue", value: money(net), negative: net < 0,
          detail: <Change value={net} before={addMoney(previous.income, -previous.paid)} />,
          onClick: () => navigate({ section: "balance-sheet" }) },
        { title: "Rent dues today", icon: Clock3, color: "violet", value: money(totals.outstanding),
          detail: `${quantity(totals.tenantsOwing, "tenant")} with a balance`, onClick: () => navigate({ section: "defaulters" }) },
      ];
    case "expenses":
      return [
        { title: "Recorded expenses", icon: ReceiptText, color: "blue", value: money(expenses.all.amount),
          detail: quantity(expenses.all.count, "expense"), onClick: records() },
        { title: "Paid", icon: CheckCheck, value: money(totals.paid),
          detail: <Change value={totals.paid} before={previous.paid} expense />, onClick: records("paid") },
        { title: "Pending", icon: Clock3, color: "orange", value: money(expenses.pending.amount),
          detail: quantity(expenses.pending.count, "expense"), onClick: records("pending") },
        { title: "Disputed", icon: CircleAlert, color: "rose", value: money(expenses.disputed.amount),
          detail: quantity(expenses.disputed.count, "expense"), onClick: records("disputed") },
      ];
    case "occupancy":
      return [
        { title: "Total beds", icon: BedDouble, color: "violet", value: count(totals.totalBeds),
          detail: `${quantity(totals.inactiveRooms, "inactive room")} excluded`, onClick: records() },
        { title: "Occupied", icon: Users, value: count(totals.occupiedBeds),
          detail: totals.totalBeds ? `${occupancy(totals)} occupancy` : "No active beds", onClick: records("occupied") },
        { title: "Available", icon: DoorOpen, color: "blue", value: count(totals.availableBeds),
          detail: totals.totalBeds ? `${percent(totals.availableBeds, totals.totalBeds)}% available to rent` : "No active beds", onClick: records("available") },
        { title: "Blocked beds", icon: Wrench, color: "orange", value: count(totals.blockedBeds),
          detail: `${quantity(totals.maintenanceRooms, "room")} in maintenance`, onClick: records("blocked") },
      ];
    case "tenants":
      return [
        { title: "Move-ins", icon: LogIn, value: count(totals.moveIns), detail: "By join or rent start date", onClick: records("move_in") },
        { title: "Move-outs", icon: LogOut, color: "violet", value: count(totals.moveOuts), detail: "By move-out date", onClick: records("move_out") },
        { title: "Net movement", icon: ArrowLeftRight, color: "blue", value: `${movement > 0 ? "+" : ""}${movement}`,
          detail: "Move-ins less move-outs", onClick: records() },
        { title: "Active tenants today", icon: Users, color: "orange", value: count(residents.active),
          detail: `${residents.averageStay === null ? "No stay data" : `${residents.averageStay}d avg. stay`} · ${residents.pending} pending` },
      ];
    case "defaulters":
      return [
        { title: "Outstanding rent", icon: IndianRupee, value: money(totals.outstanding), detail: "Prorated through today", onClick: records() },
        { title: "Tenants with dues", icon: Users, color: "blue", value: count(totals.tenantsOwing),
          detail: `Of ${quantity(residents.active, "active tenant")}`, onClick: records() },
        { title: "Accounts over 30 days", icon: CalendarClock, color: "orange", value: money(older),
          detail: `${percent(older, totals.outstanding)}% of outstanding rent`, onClick: records("", "older") },
        { title: "Disputed accounts", icon: CircleAlert, color: "rose", value: money(dues.disputed),
          detail: "Dues of tenants with a dispute", onClick: records("disputed") },
      ];
    case "maintenance":
      return [
        { title: "Requests raised", icon: Wrench, color: "blue", value: count(maintenance.total),
          detail: `${maintenance.rejected} rejected`, onClick: records() },
        { title: "Unresolved", icon: Clock3, color: "orange", value: count(maintenance.open), detail: "Open or in progress", onClick: records("unresolved") },
        { title: "Completed", icon: CheckCheck, value: count(maintenance.completed),
          detail: maintenance.total ? `${percent(maintenance.completed, maintenance.total)}% completed` : "No requests", onClick: records("finished") },
        { title: "Avg. resolution", icon: CalendarClock, color: "violet", value: maintenance.completed ? `${maintenance.avgResolutionDays}d` : "—",
          detail: "Raised to last update on completed requests" },
      ];
  }
}

function Charts({ report }: { report: Overview }) {
  const { filters, navigate } = useReportFilters();
  const { section, group, status } = filters;
  const { totals } = report;
  const setStatus = (value: string) => navigate({ status: value }, "records");
  const setGroup = (value: string) => navigate({ group: value }, "records");
  switch (section) {
    case "overview":
      return <div className="report-charts">
        <ReportChart kind="cash" report={report} />
        <BedMix report={report} />
      </div>;
    case "tenants":
      return <ReportChart kind="tenants" report={report} />;
    case "financial":
      return <BreakdownPanel title="Collection methods" description={`${money(totals.income)} in paid rent`} unit="payment" currency
        items={report.methods} selected={group} onSelect={(key) => navigate({ group: key, status: key ? "paid" : "" }, "records")} />;
    case "expenses":
      return <div className="report-charts">
        <ReportChart kind="expenses" report={report} />
        <BreakdownPanel title="Spending by category" description="All recorded costs, including unpaid bills" unit="expense" currency
          items={report.categories} selected={group} onSelect={setGroup} />
      </div>;
    case "occupancy":
      return <BreakdownPanel title="Room status" description={`${quantity(totals.totalRooms, "room")} across all floors`} unit="room"
        items={[
          ["occupied_full", totals.occupiedFullRooms], ["occupied_partial", totals.occupiedPartialRooms],
          ["vacant", totals.vacantRooms], ["maintenance", totals.maintenanceRooms], ["inactive", totals.inactiveRooms],
        ].map(([key, value]) => ({ key: String(key), value: Number(value), count: Number(value) }))}
        selected={status} onSelect={setStatus} />;
    case "defaulters":
      return <div className={report.performance.length > 1 ? "report-charts report-charts-even" : undefined}>
        <BreakdownPanel title="Age of unpaid rent" unit="tenant" currency items={report.dues.buckets} selected={group} onSelect={setGroup}
          description="Each active tenant’s full balance is grouped by the first unpaid day, starting after the last paid period or on their rent start date." />
        {report.performance.length > 1 && <BreakdownPanel title="Dues by property" unit="tenant" currency
          description="Select a property to focus the report" items={report.performance.map((row) => ({
            key: row.id, label: [row.name, row.property_code].filter(Boolean).join(" · "), value: row.outstanding, count: row.tenantsOwing,
          })).sort((left, right) => right.value - left.value)}
          onSelect={(key) => navigate({ hostelIds: [key] })} />}
      </div>;
    case "maintenance":
      return <div className="report-charts">
        <ReportChart kind="maintenance" report={report} />
        <BreakdownPanel title="Request status" description="Current status of requests raised in the period" unit="request"
          items={report.maintenance.statuses} selected={status} onSelect={setStatus} />
      </div>;
  }
}

export function ReportSections({ report }: { report: Overview }) {
  const { filters, navigate } = useReportFilters();
  if (filters.section === "balance-sheet") return null;
  const metrics = metricsFor(filters.section, report, navigate);
  return (
    <div className="report-sections">
      {metrics.length > 0 && <Metrics items={metrics} />}
      <Charts report={report} />
      {filters.section === "overview" ? <>
        <Insights report={report} />
        <PropertyPerformanceTable report={report} />
      </> : <ReportRecords section={filters.section} />}
    </div>
  );
}
