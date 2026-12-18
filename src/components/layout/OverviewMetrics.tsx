import { ValueInfo } from "../ui/value-info";
import { CreditCard, CalendarDays, WalletCards, TrendingUp, Building2 } from "lucide-react";
import type { ReactNode } from "react";
import { Metric } from "../ui/motion";

export function ProgressLine({ value }: { value: number }) {
  return (
    <div aria-hidden="true" className="progress-line">
      <span style={{ transform: `scaleX(${Math.min(100, Math.max(0, value)) / 100})` }} />
    </div>
  );
}

type Statement = {
  period: string;
  received: number;
  expected: number;
  rate: number;
  outstanding: number;
  expenses: number;
  net: number;
};

const rupees = (amount: number) => "₹" + amount.toLocaleString("en-IN");

export function CollectionStatement({
  period,
  received,
  expected,
  rate,
  outstanding,
  expenses,
  net,
}: Statement) {
  return (
    <section className="collection-statement" aria-label="Monthly finances">
      <div className="rent-reconciliation">
        <div className="statement-period">
          <h3>
            <CreditCard />
            Rent Collected
          </h3>
          <span>
            <CalendarDays />
            {period}
          </span>
        </div>
        <ValueInfo
          className="received-value"
          label="Rent collected"
          detail={`Total paid rent recorded for ${period}. Disputed payments aren't included.`}
        >
          <Metric value={rupees(received)} />
        </ValueInfo>
        <ProgressLine value={rate} />
        <div className="statement-balance">
          <span>{expected > 0 ? `${rate}% collected` : "No payment activity yet"}</span>
          <ValueInfo
            label="Expected rent collection"
            detail={
              expected > 0
                ? "Rent received plus the agreed rent for eligible tenants whose billing period doesn’t cover month-end."
                : "Expected rent appears once tenants and their rental terms are set up."
            }
          >
            {rupees(expected)} expected
          </ValueInfo>
        </div>
        {expected > 0 && (
          <ValueInfo
            className="outstanding-value"
            label="Outstanding rent"
            detail="The difference between expected and collected rent for this month. This isn’t a tenant’s prorated balance through today."
          >
            {rupees(outstanding)} outstanding
          </ValueInfo>
        )}
      </div>
      <dl className="cash-flow">
        <div>
          <dt>
            <WalletCards />
            Expenses
          </dt>
          <dd>
            <ValueInfo
              label="Expenses"
              detail={
                expenses > 0
                  ? "Property operating costs recorded during this period."
                  : "No operating expenses have been recorded for this period."
              }
            >
              <Metric value={rupees(expenses)} />
            </ValueInfo>
          </dd>
          <dd>{period}</dd>
        </div>
        <div>
          <dt>
            <TrendingUp />
            Net Cash Flow
          </dt>
          <dd className={net < 0 ? "text-destructive" : undefined}>
            <ValueInfo
              label="Net cash flow"
              detail={`${rupees(received)} in paid rent minus ${rupees(expenses)} in recorded expenses. ${net < 0 ? "Expenses exceeded collections." : net > 0 ? "Collections exceeded expenses." : "Collections and expenses were equal."}`}
            >
              <Metric value={rupees(net)} />
            </ValueInfo>
          </dd>
          <dd>{period}</dd>
        </div>
      </dl>
    </section>
  );
}

type Occupancy = {
  occupiedBeds: number;
  totalBeds: number;
  vacantBeds: number;
  occupiedRooms: number;
  vacantRooms: number;
  maintenanceRooms: number;
  inactiveRooms: number;
};

type Property = Pick<Occupancy, "occupiedBeds" | "totalBeds"> & {
  id: string;
  name: string;
  occupiedRooms?: number;
  totalRooms?: number;
};

export function OccupancyOverview({
  occupancy,
  properties,
  rate,
  tenants,
  action,
}: {
  occupancy: Occupancy;
  properties: Property[];
  rate: number;
  tenants?: number;
  action?: ReactNode;
}) {
  const rooms = [
    ["Occupied", occupancy.occupiedRooms],
    ["Vacant", occupancy.vacantRooms],
    ["Maintenance", occupancy.maintenanceRooms],
    ["Inactive", occupancy.inactiveRooms],
  ] as const;
  return (
    <div className="occupancy-grid">
      <section>
        <div className="overview-heading">
          <h3>Room Occupancy</h3>
          <span>
            {occupancy.occupiedBeds} / {occupancy.totalBeds} beds
          </span>
        </div>
        <div className="occupancy-chart">
          <div className="occupancy-ring">
            <svg viewBox="0 0 110 110" fill="none" aria-hidden="true">
              <circle cx="55" cy="55" r="47" stroke="hsl(var(--border))" strokeWidth="10" />
              {rate > 0 && (
                <circle
                  className="occupancy-arc"
                  cx="55"
                  cy="55"
                  r="47"
                  stroke="hsl(var(--brand))"
                  strokeWidth="10"
                  pathLength="100"
                  strokeDasharray="100"
                  strokeDashoffset={100 - Math.min(rate, 100)}
                  strokeLinecap="round"
                />
              )}
            </svg>
            <ValueInfo
              label="Bed occupancy"
              detail={`${occupancy.occupiedBeds} of ${occupancy.totalBeds} beds occupied. Room counts are shown separately.`}
            >
              {rate}%
            </ValueInfo>
          </div>
          <dl>
            {rooms.map(([name, count]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  {count} <span className="sr-only">rooms</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        {tenants !== undefined && (
          <div className="occupancy-foot">
            <span>Total tenants: {tenants.toLocaleString("en-IN")}</span>
            <span>
              {occupancy.totalBeds === 0
                ? "No beds configured yet"
                : `${occupancy.vacantBeds} bed${occupancy.vacantBeds === 1 ? "" : "s"} available`}
            </span>
          </div>
        )}
      </section>
      {(properties.length > 0 || action) && (
        <section className="property-progress">
          <div className="overview-heading flex-wrap">
            {properties.length > 0 && <h3>By Property</h3>}
            {action ?? <Building2 className="size-4" />}
          </div>
          {properties.slice(0, 4).map((row) => (
            <div key={row.id}>
              <div className="overview-heading">
                <span className="min-w-0 break-words">{row.name}</span>
                <span className="shrink-0">
                  {row.occupiedBeds}/{row.totalBeds} beds
                </span>
              </div>
              {row.totalRooms !== undefined && row.occupiedRooms !== undefined && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {row.occupiedRooms} / {row.totalRooms} rooms occupied
                </p>
              )}
              <ProgressLine
                value={row.totalBeds > 0 ? Math.round((row.occupiedBeds / row.totalBeds) * 100) : 0}
              />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
