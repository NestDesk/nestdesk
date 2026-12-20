import type { ReactNode } from "react";
import { Clock3 } from "lucide-react";
import { formatDateInIndia, toIndianDateString } from "../../lib/date";
import { getReminderCycle, reminderMessage } from "../../lib/messaging/rent-reminder-details";
import { createOwnerPreview } from "../../lib/owner-preview";
import { PantryArtwork } from "../food-mess/PantryArtwork";
import { BuildingMark } from "../hostels/setup/BuildingMark";
import { rupees } from "../layout/OverviewMetrics";
import { TenancyBadge } from "../tenants/TenancyBadge";
import { productPages } from "./ProductPage";

function Example({ topic, title, children }: {
  topic: keyof typeof productPages;
  title: string;
  children: ReactNode;
}) {
  const Icon = productPages[topic].icon;
  const tone = topic === "rooms" || topic === "hostel" ? "bed-figure" : "rent-figure";
  return (
    <figure className={`business-figure product-example ${tone}`}>
      <figcaption className="figure-label">
        <Icon aria-hidden="true" /> {title}
        <span>Sample data</span>
      </figcaption>
      {children}
    </figure>
  );
}

function BedMap({ total, occupied }: { total: number; occupied: number }) {
  return (
    <span className="bed-map" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => <span key={i} data-occupied={i < occupied} />)}
    </span>
  );
}

export function MessExample() {
  const replies = [
    { label: "Attending", count: 30, color: "bg-brand" },
    { label: "Skipping", count: 6, color: "bg-amber-500" },
    { label: "No reply", count: 4, color: "bg-muted-foreground/40" },
  ];
  return (
    <Example topic="mess" title="Monday lunch">
      <div className="my-5 flex items-center justify-between gap-2">
        <div>
          <strong className="text-2xl font-semibold tracking-tight">Rajma chawal</strong>
          <p className="mt-0.5 text-sm">Cucumber raita and salad</p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />12:30–2:00 pm
          </p>
        </div>
        <div className="w-[38%] shrink-0"><PantryArtwork /></div>
      </div>
      <div className="rounded-2xl border bg-card/90 p-3.5 text-sm tabular-nums">
        <p className="font-medium">Tenant replies</p>
        <div aria-hidden="true" className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full">
          {replies.map(({ label, color, count }) => (
            <span key={label} className={color} style={{ flex: count }} />
          ))}
        </div>
        <dl className="mess-example-counts">
          {replies.map(({ label, count }) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}
        </dl>
        <p className="mt-3 border-t pt-3 font-medium">Serving log</p>
        <dl className="mess-example-counts">
          <div><dt>Prepared</dt><dd>33</dd></div>
          <div><dt>Served</dt><dd>31</dd></div>
          <div><dt>Unserved</dt><dd>2</dd></div>
        </dl>
      </div>
    </Example>
  );
}

export async function HostelExample() {
  const { dashboard } = await createOwnerPreview();
  const { summary, tenants } = dashboard.overview;
  return (
    <Example topic="hostel" title="Hostel overview">
      <strong>{summary.occupiedBeds} <small>of {summary.totalBeds} beds occupied</small></strong>
      <BedMap total={summary.totalBeds} occupied={summary.occupiedBeds} />
      <p className="mb-2 mt-5 text-sm font-medium">Recent move-ins</p>
      <dl className="figure-lines">
        {tenants.recent.map((tenant) => (
          <div key={tenant.id}>
            <dt>{tenant.name} <span>· Room {tenant.room}</span></dt>
            <dd>{formatDateInIndia(tenant.joinDate, { day: "numeric", month: "short" })}</dd>
          </div>
        ))}
      </dl>
    </Example>
  );
}

export async function ColivingExample() {
  const { dashboard } = await createOwnerPreview();
  const { properties, summary } = dashboard.overview;
  return (
    <Example topic="coliving" title="Across locations">
      <strong>{summary.vacantBeds} <small>beds available</small></strong>
      <ul className="grid gap-3">
        {properties.map(({ id, name, occupiedBeds, totalBeds }) => (
          <li key={id} className="product-property">
            <BuildingMark floors={1} />
            <div>
              <p className="flex flex-wrap justify-between gap-x-2 text-sm font-medium">
                {name}<span className="text-muted-foreground">{totalBeds - occupiedBeds} free</span>
              </p>
              <BedMap total={totalBeds} occupied={occupiedBeds} />
            </div>
          </li>
        ))}
      </ul>
    </Example>
  );
}

export async function RentExample() {
  const { dashboard, ledger } = await createOwnerPreview();
  const pending = ledger.filter((row) => (row.pending ?? 0) > 0);
  const collected = Math.round(dashboard.received / dashboard.expected * 100);
  return (
    <Example topic="rent" title="Rent collected">
      <strong>{rupees(dashboard.received)} <small>of {rupees(dashboard.expected)}</small></strong>
      <div className="h-2 overflow-hidden rounded-full bg-primary/10">
        <div className="h-full rounded-full bg-primary" style={{ width: collected + "%" }} />
      </div>
      <p className="mt-2 flex justify-between text-xs text-muted-foreground">
        {dashboard.period}<span>{collected}% collected</span>
      </p>
      <p className="mb-2 mt-6 text-sm font-medium">Pending this month</p>
      <dl className="figure-lines">
        {pending.map((row) => (
          <div key={row.id}>
            <dt>{row.full_name} <span>· Room {row.room_number}</span></dt>
            <dd>{rupees(row.pending ?? 0)}</dd>
          </div>
        ))}
      </dl>
    </Example>
  );
}

export function ReminderExample() {
  const today = toIndianDateString();
  const cycle = getReminderCycle({
    rentStart: today.slice(0, 7) + "-01", agreedRent: 6500, coveredThrough: null,
  }, today);
  const message = reminderMessage({
    ...cycle, name: "Aditi", property: "Example PG", room: "101", upi: null,
    tenantId: "demo", hostelId: "demo", phone: "", lastSent: null, count: 0,
  });
  return (
    <Example topic="reminders" title="WhatsApp preview">
      <blockquote className="mt-5 whitespace-pre-line rounded-2xl rounded-tr-none bg-card p-5 text-sm leading-relaxed shadow-soft">
        {message}
      </blockquote>
    </Example>
  );
}

export async function TenantExample() {
  const { tenants } = await createOwnerPreview();
  const resident = tenants[0];
  return (
    <Example topic="tenants" title="Tenant record">
      <div className="my-5 flex flex-wrap items-center gap-3">
        <strong className="text-2xl font-semibold tracking-tight">{resident.full_name}</strong>
        <TenancyBadge status={resident.status} />
      </div>
      <dl className="figure-lines">
        <div><dt>Room</dt><dd>{resident.room_number}</dd></div>
        <div><dt>Moved in</dt><dd>{formatDateInIndia(resident.join_date)}</dd></div>
        <div><dt>Monthly rent</dt><dd>{rupees(resident.agreed_rent_amount ?? 0)}</dd></div>
        <div><dt>Rent paid through</dt><dd>{formatDateInIndia(resident.covered_till)}</dd></div>
      </dl>
    </Example>
  );
}

export async function OccupancyExample() {
  const { dashboard, roomsByHostel } = await createOwnerPreview();
  const property = dashboard.overview.properties.find((item) => item.vacantRooms > 0) ?? dashboard.overview.properties[0];
  return (
    <Example topic="rooms" title={property.name + " · Floor 1"}>
      <strong>{property.totalBeds - property.occupiedBeds} <small>beds available</small></strong>
      <dl className="figure-lines">
        {roomsByHostel[property.id].map(({ id, room_number, capacity, occupancy }) => (
          <div key={id}>
            <dt>Room {room_number}</dt>
            <dd className="flex items-center gap-3">
              <BedMap total={capacity} occupied={occupancy} />
              <span className={occupancy === capacity ? "text-muted-foreground" : "text-primary"}>
                {occupancy === capacity ? "Full" : (capacity - occupancy) + " free"}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </Example>
  );
}
