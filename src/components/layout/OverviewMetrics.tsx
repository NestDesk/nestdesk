import { ValueInfo } from "../ui/value-info";
import Link from "next/link";
import { CreditCard, CalendarDays, WalletCards, TrendingUp, ChevronRight, Users } from "lucide-react";
import type { ReactNode } from "react";
import type { summarizeDashboardOccupancy } from "../../lib/dashboard-totals";
import { formatDateInIndia } from "../../lib/date";
import { Metric } from "../ui/motion";

const pages = {
  Payments: "/payments",
  Expenses: "/expenses",
  "Cash Flow": "/reports",
  Occupancy: "/occupancy",
  "My Properties": "/hostels",
  Tenants: "/tenants",
} as const;

type Navigate = (page: keyof typeof pages) => void;

// The public phone demo switches local screens instead of opening signed-in routes.
function OverviewLink({ page, onNavigate, action, children }: {
  page: keyof typeof pages;
  onNavigate?: Navigate;
  action?: boolean;
  children: ReactNode;
}) {
  const className = action ? "overview-action" : "overview-link";
  const content = <>{children}<ChevronRight aria-hidden="true" /></>;
  return onNavigate ? (
    <button type="button" className={className} onClick={() => onNavigate(page)}>{content}</button>
  ) : (
    <Link href={pages[page]} className={className}>{content}</Link>
  );
}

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
  onNavigate?: Navigate;
};

export const rupees = (amount: number) => "₹" + amount.toLocaleString("en-IN");

export function CollectionStatement({
  period,
  received,
  expected,
  rate,
  outstanding,
  expenses,
  net,
  onNavigate,
}: Statement) {
  return (
    <section className="collection-statement" aria-label="Monthly finances">
      <div className="rent-reconciliation">
        <div className="statement-period">
          <h3>
            <OverviewLink page="Payments" onNavigate={onNavigate}>
              <CreditCard aria-hidden="true" /> Rent Collected
            </OverviewLink>
          </h3>
          <span>
            <CalendarDays />
            {period}
          </span>
        </div>
        <div className="statement-amounts">
          <ValueInfo
            className="received-value"
            label="Rent collected"
            detail={`Total paid rent recorded for ${period}. Disputed payments aren't included.`}
          >
            <Metric value={rupees(received)} />
          </ValueInfo>
          {expected > 0 && (
            <ValueInfo
              className={outstanding > 0 ? "outstanding-value text-warning bg-warning/10" : "outstanding-value text-success bg-success/10"}
              label="Outstanding rent"
              detail="The difference between expected and collected rent for this month. This isn’t a tenant’s prorated balance through today."
            >
              {rupees(outstanding)}
              <small className="block text-xs font-medium">Outstanding</small>
            </ValueInfo>
          )}
        </div>
        <ProgressLine value={rate} />
        <div className="statement-balance">
          <span>{expected > 0 ? `${rate}% collected` : "No payment activity yet"}</span>
          <ValueInfo
            className="expected-value"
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
      </div>
      <dl className="cash-flow">
        <div>
          <dt>
            <OverviewLink page="Expenses" onNavigate={onNavigate}>
              <WalletCards aria-hidden="true" /> Expenses
            </OverviewLink>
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
            <OverviewLink page="Cash Flow" onNavigate={onNavigate}>
              <TrendingUp aria-hidden="true" /> Net Cash Flow
            </OverviewLink>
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

type Overview = ReturnType<typeof summarizeDashboardOccupancy>;

function TenantOverview({ tenants, onNavigate }: { tenants: Overview["tenants"]; onNavigate?: Navigate }) {
  const statuses = [
    ["Active", tenants.active],
    ["Pending", tenants.pending],
    ["Moved out", tenants.moved_out],
    ["Rejected", tenants.rejected],
  ] as const;
  return (
    <section className="tenant-overview">
      <h3>
        <OverviewLink page="Tenants" onNavigate={onNavigate}>
          <Users aria-hidden="true" /> Tenants
        </OverviewLink>
      </h3>
      <dl className="tenant-counts">
        {statuses.map(([label, count]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{count.toLocaleString("en-IN")}</dd>
          </div>
        ))}
      </dl>
      {tenants.recent.length ? (
        <>
          <div className="overview-heading text-xs text-muted-foreground">
            <span>Recent move-ins</span>
            <span>Monthly rent</span>
          </div>
          <ul>
            {tenants.recent.map(({ id, name, joinDate, room, property, rent }) => (
              <li key={id} className="overview-heading">
                <div className="min-w-0">
                  <p className="font-medium">
                    {name}{" "}
                    {joinDate && (
                      <time dateTime={joinDate} className="whitespace-nowrap text-xs font-normal text-muted-foreground">
                        ({formatDateInIndia(joinDate)})
                      </time>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {room ? `Room ${room}` : "Unassigned"}{property && ` · ${property}`}
                  </p>
                </div>
                <strong className="shrink-0 font-semibold">{rent == null ? "—" : rupees(rent)}</strong>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">No active tenants yet.</p>
      )}
    </section>
  );
}

export function OccupancyOverview({
  occupancy,
  properties,
  rate,
  tenants,
  hasProperties,
  onNavigate,
}: {
  occupancy: Omit<Overview["summary"], "totalRooms">;
  properties: Pick<Overview["properties"][number],
    "id" | "name" | "occupiedBeds" | "totalBeds" | "occupiedFullRooms" | "occupiedPartialRooms" | "totalRooms"
  >[];
  rate: number;
  tenants?: Overview["tenants"];
  hasProperties: boolean;
  onNavigate?: Navigate;
}) {
  const rooms = [
    ["Fully occupied", occupancy.occupiedFullRooms],
    ["Partially occupied", occupancy.occupiedPartialRooms],
    ["Vacant", occupancy.vacantRooms],
    ["Maintenance", occupancy.maintenanceRooms],
    ["Inactive", occupancy.inactiveRooms],
  ] as const;
  return (
    <div className="occupancy-grid">
      <section>
        <div className="overview-heading">
          <h3>
            {tenants ? (
              <OverviewLink page="Occupancy" onNavigate={onNavigate}>Room Occupancy</OverviewLink>
            ) : "Room Occupancy"}
          </h3>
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
            <span>Active tenants: {tenants.active.toLocaleString("en-IN")}</span>
            <span>
              {occupancy.totalBeds === 0
                ? "No beds configured yet"
                : `${occupancy.vacantBeds} bed${occupancy.vacantBeds === 1 ? "" : "s"} available`}
            </span>
          </div>
        )}
      </section>
      <section className="property-progress">
        <div className="overview-heading flex-wrap">
          <h3>
            <OverviewLink page="My Properties" onNavigate={onNavigate}>My Properties</OverviewLink>
          </h3>
          {hasProperties && (
            <OverviewLink page="My Properties" onNavigate={onNavigate} action>Room Setup</OverviewLink>
          )}
        </div>
        {!properties.length && (
          <p className="text-sm text-muted-foreground">
            No rooms available yet. Complete property setup to view occupancy.
          </p>
        )}
        {properties.slice(0, 4).map((row) => (
          <div key={row.id}>
            <div className="overview-heading">
              <span className="min-w-0 break-words">{row.name}</span>
              <span className="shrink-0">
                {row.occupiedBeds}/{row.totalBeds} beds
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {row.occupiedFullRooms + row.occupiedPartialRooms} / {row.totalRooms} rooms occupied
            </p>
            <ProgressLine
              value={row.totalBeds > 0 ? Math.round((row.occupiedBeds / row.totalBeds) * 100) : 0}
            />
          </div>
        ))}
      </section>
      {tenants && <TenantOverview tenants={tenants} onNavigate={onNavigate} />}
    </div>
  );
}
