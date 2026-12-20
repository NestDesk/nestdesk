"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Building2, CalendarDays, ChevronDown, CookingPot, EyeOff, LayoutDashboard, Loader2, Package, Pencil, Plus,
  Receipt, RefreshCw, Save, Send, Utensils,
} from "lucide-react";
import { toast } from "sonner";
import { MenuEditor } from "../../../components/food-mess/MenuEditor";
import { WeeklyMenu } from "../../../components/food-mess/WeeklyMenu";
import { MessExpenses } from "../../../components/food-mess/MessExpenses";
import { MessStock } from "../../../components/food-mess/MessStock";
import { MealService } from "../../../components/food-mess/MealService";
import { MessDashboard } from "../../../components/food-mess/MessDashboard";
import { useMessResource } from "../../../components/food-mess/useMessResource";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "../../../components/ui/dialog";
import { PortalLoading } from "../../../components/ui/portal-loading";
import { createEmptyMenu, messMenuSchema, type MessMenu, type MessMenuRow } from "../../../lib/food-mess";

type Property = { id: string; name: string; city: string | null };
type OwnerData = { hostels: Property[]; menus: MessMenuRow[] };
const views = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Menu", icon: CalendarDays },
  { label: "Meals", icon: CookingPot },
  { label: "Stock", icon: Package },
  { label: "Expenses", icon: Receipt },
] as const;

function MessWorkspace({ data }: { data: OwnerData }) {
  const [property, setProperty] = useState(data.hostels[0]);
  const [view, setView] = useState<typeof views[number]["label"]>("Dashboard");
  const [menus, setMenus] = useState(data.menus);
  const [edits, setEdits] = useState<Record<string, MessMenu | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const saved = menus.find((row) => row.hostel_id === property.id);
  const published = saved?.is_published;
  const draft = edits[property.id];
  const editing = !saved || !!draft;

  function edit(menu?: MessMenu) {
    setEdits((previous) => ({ ...previous, [property.id]: menu }));
  }

  async function save(publish: boolean) {
    const parsed = messMenuSchema.safeParse(draft ?? saved?.menu ?? createEmptyMenu());
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/food-mess", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hostel_id: property.id, menu: parsed.data, is_published: publish }),
      });
      const result = await response.json();
      if (!response.ok) {
        toast.error(result.error ?? "Could not save the menu.");
        return;
      }
      setMenus((rows) => [...rows.filter((row) => row.hostel_id !== property.id), result.menu]);
      edit(undefined);
      setUnpublishing(false);
      toast.success(publish ? "Menu published to tenants." : published ? "Menu hidden from tenants." : "Draft saved.");
    } catch {
      toast.error("Could not save the menu. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <label className="relative flex w-full min-w-0 items-center sm:max-w-[19rem]">
          <Building2 aria-hidden="true" className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
          <select aria-label="Property" value={property.id} disabled={saving}
            className="h-10 w-full cursor-pointer appearance-none truncate rounded-lg border border-input bg-card pl-9 pr-8 text-sm font-medium"
            onChange={(event) => setProperty(data.hostels[event.target.selectedIndex])}>
            {data.hostels.map((item) => (
              <option key={item.id} value={item.id}>{[item.name, item.city].filter(Boolean).join(", ")}</option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
        </label>
        <div role="group" aria-label="Mess views" className="mess-views flex items-center gap-1">
          {views.map(({ label, icon: Icon }) => (
            <Button key={label} size="sm" variant="ghost" aria-pressed={view === label}
              className="text-muted-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              onClick={() => setView(label)}>
              <Icon aria-hidden="true" />{label}
            </Button>
          ))}
        </div>
      </header>

      {view === "Dashboard" && <MessDashboard key={property.id} propertyId={property.id} row={saved} open={setView} />}
      {view === "Menu" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
              <Badge variant={published ? "success" : "secondary"}>{published ? "Published" : "Draft"}</Badge>
              <span>{published ? editing ? "Tenants see the last published menu." : "Visible to active tenants."
                : "Only you can see this menu."}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {editing ? (
                <>
                  {saved && <Button disabled={saving} variant="ghost" size="sm" onClick={() => edit(undefined)}>Cancel</Button>}
                  {!published && (
                    <Button disabled={saving || !draft} size="sm" variant="outline" onClick={() => save(false)}>
                      <Save />Save draft
                    </Button>
                  )}
                </>
              ) : (
                <>
                  {published && (
                    <Button size="sm" variant="ghost" onClick={() => setUnpublishing(true)}>
                      <EyeOff />Unpublish
                    </Button>
                  )}
                  <Button size="sm" variant={published ? "default" : "outline"} disabled={saving} onClick={() => edit(saved.menu)}>
                    <Pencil />Edit menu
                  </Button>
                </>
              )}
              {(editing || !published) && (
                <Button size="sm" disabled={saving || (!saved && !draft)} onClick={() => save(true)}>
                  {saving ? <Loader2 className="animate-spin" /> : <Send />}
                  {published ? "Publish changes" : "Publish menu"}
                </Button>
              )}
            </div>
          </div>
          {editing
            ? <MenuEditor key={property.id} menu={draft ?? createEmptyMenu()} disabled={saving} onChange={edit} />
            : <WeeklyMenu key={property.id} row={saved} />}
        </>
      )}
      {view === "Meals" && <MealService key={property.id} propertyId={property.id} menu={published ? saved.menu : undefined} />}
      {view === "Stock" && <MessStock key={property.id} propertyId={property.id} openExpenses={() => setView("Expenses")} />}
      {view === "Expenses" && <MessExpenses key={property.id} property={property} />}

      <Dialog open={unpublishing} onOpenChange={(open) => { if (!saving) setUnpublishing(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unpublish the menu?</DialogTitle>
            <DialogDescription>
              Tenants at {property.name} will no longer see the menu. You can edit and republish it later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button disabled={saving} variant="outline" onClick={() => setUnpublishing(false)}>Cancel</Button>
            <Button disabled={saving} onClick={() => save(false)}>Unpublish</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function OwnerFoodMessPage() {
  const { data, failed, planRequired, reload } = useMessResource<OwnerData>("/api/food-mess");

  if (planRequired) return (
    <Card className="mx-auto grid max-w-lg justify-items-center gap-3 p-6 text-center sm:mt-8 sm:p-8">
      <Utensils className="size-6 text-primary" aria-hidden="true" />
      <h2 className="text-xl font-semibold tracking-tight">Food/Mess is included in every paid plan</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Share menus with tenants, plan portions from their replies and track kitchen stock and food costs.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button asChild><Link href="/subscriptions">Compare plans</Link></Button>
        <Button variant="outline" asChild><Link href="/features/food-mess-management">See how it works</Link></Button>
      </div>
    </Card>
  );
  if (failed) return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
      <p role="alert" className="text-sm">Could not load Food/Mess.</p>
      <Button variant="outline" onClick={reload}>
        <RefreshCw /> Try again
      </Button>
    </Card>
  );
  if (!data) return <PortalLoading />;
  if (!data.hostels.length) return (
    <Card className="grid justify-items-center gap-3 border-dashed px-5 py-12 text-center">
      <Building2 className="size-6 text-primary" aria-hidden="true" />
      <h2 className="font-semibold">Add a property first</h2>
      <p className="text-sm text-muted-foreground">Menus, stock and expenses are managed separately for each property.</p>
      <Button asChild><Link href="/hostels/new"><Plus />Add property</Link></Button>
    </Card>
  );
  return <MessWorkspace data={data} />;
}
