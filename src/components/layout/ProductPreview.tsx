"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { BatteryFull, Menu, Signal, Wifi } from "lucide-react";
import type { OwnerPreview } from "../../lib/owner-preview";
import { formatPlanLabel } from "../../lib/subscriptions";
import { BrandMark } from "./BrandMark";
import { DashboardOverview } from "./OverviewMetrics";
import { ownerPageDetails } from "./owner-page-details";
import { ThemeToggle } from "./ThemeToggle";
import { Indicator } from "../ui/motion";
import { Popover, PopoverBoundary, PopoverClose, PopoverContent, PopoverTrigger } from "../ui/popover";

const PreviewScreens = dynamic(() => import("./PreviewScreens"), {
  loading: () => <p role="status" className="p-4 text-center text-sm text-muted-foreground">Loading preview…</p>,
});

type OwnerPage = (typeof ownerPageDetails)[number]["title"];
const tabTitles = ["Dashboard", "Tenants", "Payments"] as const satisfies readonly OwnerPage[];
const menuTitles = ["My Properties", "Occupancy", "Expenses", "Food/Mess", "Reports", "Subscriptions & Usage"] as const satisfies readonly OwnerPage[];
export type PreviewView = (typeof tabTitles | typeof menuTitles)[number];

function screenFor<T extends PreviewView>(title: T) {
  const { icon } = ownerPageDetails.find((page) => page.title === title)!;
  return { title, icon };
}
const tabs = tabTitles.map(screenFor);
const menuViews = menuTitles.map(screenFor);

export function ProductPreview({ preview }: { preview: OwnerPreview }) {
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
      aria-label="Interactive owner portal demo with sample data"
    >
      <PopoverBoundary.Provider value={screen}>
        <div className="preview-frame">
          <div className="preview-screen" ref={setScreen}>
            <div className="preview-status" aria-hidden="true">
              9:41 · Demo
              <span className="flex items-center gap-1">
                <Signal className="size-3.5" />
                <Wifi className="size-3.5" />
                <BatteryFull className="size-5" />
              </span>
            </div>
            <div className="preview-top">
              <h2 className="flex min-w-0 items-center gap-2 font-semibold leading-tight tracking-tight" aria-live="polite">
                <BrandMark className="size-7 shrink-0" />
                {active}
              </h2>
              <div className="flex shrink-0 items-center gap-1">
                <ThemeToggle />
                <Popover>
                  <PopoverTrigger className="preview-avatar" aria-label="Demo owner account">DO</PopoverTrigger>
                  <PopoverContent aria-label="Demo owner account" className="text-sm">
                    <strong>Demo Owner</strong>
                    <p className="text-xs text-muted-foreground">{formatPlanLabel(preview.dashboard.currentPlan)} plan</p>
                    <PopoverClose onClick={() => setActive("Subscriptions & Usage")} className="mt-2 w-full rounded-lg bg-accent px-3 py-2 text-accent-foreground">
                      Subscriptions &amp; Usage
                    </PopoverClose>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            <div key={active} className="preview-body" role="region" aria-label={active + " preview"} tabIndex={0}>
              <div className="workspace-page">
                {active === "Dashboard" ? (
                  <div className="owner-overview">
                    <DashboardOverview {...preview.dashboard} onNavigate={setActive} />
                  </div>
                ) : (
                  <PreviewScreens active={active} preview={preview} />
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
