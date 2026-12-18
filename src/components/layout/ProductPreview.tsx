"use client";

import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  CreditCard,
  WalletCards,
  BedDouble,
  BatteryFull,
  Menu,
  Signal,
  Wifi,
  Building2,
  Search,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { CollectionStatement, OccupancyOverview, ProgressLine } from "./OverviewMetrics";
import { Indicator } from "../ui/motion";
import { Popover, PopoverBoundary, PopoverClose, PopoverContent, PopoverTrigger } from "../ui/popover";

// Snapshot transcribed from the public tour (screenshots 2, 4, 5 and 6).
// Never request a signed-in account or expose contact details in this preview.
const tabs = [
  { title: "Dashboard", icon: LayoutDashboard },
  { title: "Tenants", icon: Users },
  { title: "Payments", icon: CreditCard },
] as const;
const menuViews = [
  { title: "Expenses", icon: WalletCards },
  { title: "Occupancy", icon: BedDouble },
] as const;
type PreviewView = (typeof tabs | typeof menuViews)[number]["title"];

const properties = [
  { id: "sunny", name: "Sunny Boys Hostel & PG", occupiedBeds: 3, totalBeds: 16 },
  { id: "sriram", name: "Sriram Hostel", occupiedBeds: 0, totalBeds: 24 },
];
const occupancy = {
  occupiedBeds: 3,
  totalBeds: 40,
  vacantBeds: 37,
  occupiedRooms: 3,
  vacantRooms: 21,
  maintenanceRooms: 0,
  inactiveRooms: 0,
};

const residents = [
  { name: "Sunny Ansari", room: "G01", rent: "₹3,500", status: "Rent Paid" },
  { name: "Mithun Tyagi", room: "G01", rent: "₹5,000", status: "₹1,333 pending" },
  { name: "Junaid Ahmad", room: "G04", rent: "₹2,500", status: "₹917 pending" },
];

function PreviewList({ payments }: { payments: boolean }) {
  const [query, setQuery] = useState("");
  // The tour shows one payment; a tenant's agreed rent is not a payment record.
  const visible = payments ? residents.slice(0, 1) : residents;
  const matches = visible.filter(({ name, room }) =>
    (name + " " + room).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="preview-list">
      <h3 className="mb-3 flex items-center gap-2 font-medium">
        <Building2 className="size-4 text-primary" />
        {properties[0].name}
      </h3>
      <label className="preview-search">
        <Search />
        <input
          aria-label="Search demo tenants"
          type="search"
          placeholder="Search tenant or room"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {matches.map(({ name, room, rent, status }) => (
        <div className="preview-row" key={name}>
          <div className="flex items-center gap-2.5">
            <span className="preview-avatar">
              {name
                .split(" ")
                .map((word) => word[0])
                .join("")}
            </span>
            <span>
              {name}
              <small>Room {room}</small>
            </span>
          </div>
          <span className="text-right">
            <span className={status === "Rent Paid" ? "text-success" : "text-warning"}>
              {payments ? rent + " received" : status}
            </span>
            <small>{payments ? "17 Jun 2026" : rent + " / month"}</small>
          </span>
        </div>
      ))}
      {!matches.length && (
        <p className="py-10 text-center text-muted-foreground" role="status">
          No matching tenants
        </p>
      )}
    </div>
  );
}

export function ProductPreview() {
  const [active, setActive] = useState<PreviewView>("Dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [screen, setScreen] = useState<HTMLDivElement | null>(null);
  const activeTab = menuOpen ? undefined : tabs.find(({ title }) => title === active);
  const indicator = (
    <Indicator id="preview-tab" className="absolute inset-0 -z-10 rounded-[inherit] bg-[var(--island-active)]" />
  );

  return (
    <section
      className="product-preview"
      aria-label="Interactive owner portal preview with the June 2026 product tour"
    >
      <PopoverBoundary.Provider value={screen}>
        <div className="preview-frame">
          <div className="preview-screen" ref={setScreen}>
            <div className="preview-status" aria-hidden="true">
              9:41
              <span className="flex items-center gap-1">
                <Signal className="size-3.5" />
                <Wifi className="size-3.5" />
                <BatteryFull className="size-5" />
              </span>
            </div>
            <div className="preview-top">
              <h2 className="flex items-center gap-2 font-semibold tracking-tight" aria-live="polite">
                <BrandMark className="size-7" />
                {active}
              </h2>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                Demo<span className="preview-avatar">AS</span>
              </span>
            </div>
            <div key={active} className="preview-body" role="region" aria-label={active + " preview"} tabIndex={0}>
              <div className="owner-overview">
                {active === "Dashboard" && (
                  <CollectionStatement
                    period="01 Jun – 30 Jun"
                    received={3500}
                    expected={9000}
                    rate={39}
                    outstanding={5500}
                    expenses={800}
                    net={2700}
                  />
                )}
                {(active === "Dashboard" || active === "Occupancy") && (
                  <OccupancyOverview
                    occupancy={occupancy}
                    properties={properties}
                    rate={8}
                    tenants={3}
                  />
                )}
                {(active === "Tenants" || active === "Payments") && (
                  <PreviewList payments={active === "Payments"} />
                )}
                {active === "Expenses" && (
                  <div className="preview-expenses">
                    <h3 className="flex items-center gap-2">
                      <Building2 className="size-4 text-primary" />
                      Total expense by property
                    </h3>
                    <strong>₹800</strong>
                    <div>
                      <div className="overview-heading">
                        <span>{properties[0].name}</span>
                        <span>₹800</span>
                      </div>
                      <ProgressLine value={100} />
                    </div>
                    <div className="overview-heading border-t pt-4">
                      <span>Internet bill · Cash</span>
                      <span>01 Jun 2026 · Paid</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div role="group" aria-label="Preview screens" className="nd-dock grid grid-cols-4">
              {tabs.map(({ title, icon: Icon }) => (
                <button
                  key={title}
                  type="button"
                  className="nd-more"
                  onClick={() => setActive(title)}
                  data-active={activeTab?.title === title}
                  aria-pressed={active === title}
                >
                  {activeTab?.title === title && indicator}
                  <Icon aria-hidden="true" />
                  {title}
                </button>
              ))}
              <Popover open={menuOpen} onOpenChange={setMenuOpen}>
                <PopoverTrigger className="nd-more" data-active={!activeTab}>
                  {!activeTab && indicator}
                  <Menu aria-hidden="true" />
                  Menu
                </PopoverTrigger>
                <PopoverContent side="top" aria-label="More preview screens" className="grid gap-1 p-2">
                  {menuViews.map(({ title, icon: Icon }) => (
                    <PopoverClose
                      key={title}
                      onClick={() => setActive(title)}
                      aria-pressed={active === title}
                      className="flex items-center gap-3 rounded-xl p-3 text-sm font-medium hover:bg-muted aria-pressed:bg-accent"
                    >
                      <Icon aria-hidden="true" className="size-5 text-primary" />
                      {title}
                    </PopoverClose>
                  ))}
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>
      </PopoverBoundary.Provider>
    </section>
  );
}
