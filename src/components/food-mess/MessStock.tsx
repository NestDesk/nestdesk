"use client";

import { useRef, useState } from "react";
import {
  Amphora, ArrowUpDown, Bean, Carrot, CheckCircle2, ChevronDown, CircleAlert, CookingPot,
  Egg, Ellipsis, LeafyGreen, Milk, Minus, Package, PackageX, Pencil, Plus, Receipt,
  RefreshCw, Search, ShoppingBasket, Trash2, Wheat, Zap,
} from "lucide-react";
import { formatDateInIndia, formatDateTimeInIndia } from "../../lib/date";
import { isLowStock, stockDirectory, stockStatus, type StockFilter, type StockItem, type StockSort } from "../../lib/mess-stock";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { ListPagination } from "../ui/list-pagination";
import { Skeleton } from "../ui/skeleton";
import { PantryArtwork } from "./PantryArtwork";
import { StockDialog, type StockChange } from "./StockDialog";
import { StockShoppingList } from "./StockShoppingList";
import { useMessResource } from "./useMessResource";
import "./stock.css";

const pageSize = 12;
const statuses = {
  all: { label: "All items", icon: Package },
  in: { label: "In stock", icon: CheckCircle2 },
  low: { label: "Low stock", icon: CircleAlert },
  out: { label: "Out of stock", icon: PackageX },
} as const;

const staples = [
  { name: "Rice", unit: "kg", icon: CookingPot, color: "text-teal-700 dark:text-teal-300 bg-teal-500/10" },
  { name: "Wheat flour", unit: "kg", icon: Wheat, color: "text-amber-700 dark:text-amber-300 bg-amber-500/10" },
  { name: "Toor dal", unit: "kg", icon: Bean, color: "text-orange-700 dark:text-orange-300 bg-orange-500/10" },
  { name: "Cooking oil", unit: "L", icon: Amphora, color: "text-yellow-700 dark:text-yellow-300 bg-yellow-500/10" },
  { name: "Milk", unit: "L", icon: Milk, color: "text-sky-700 dark:text-sky-300 bg-sky-500/10" },
  { name: "Eggs", unit: "pcs", icon: Egg, color: "text-violet-700 dark:text-violet-300 bg-violet-500/10" },
  { name: "Carrots", unit: "kg", icon: Carrot, color: "text-orange-700 dark:text-orange-300 bg-orange-500/10" },
  { name: "Spinach", unit: "kg", icon: LeafyGreen, color: "text-green-700 dark:text-green-300 bg-green-500/10" },
];

type StockProps = { propertyId: string; openExpenses: () => void };

export function MessStock({ propertyId, openExpenses }: StockProps) {
  const endpoint = "/api/food-mess/stock?hostel_id=" + encodeURIComponent(propertyId);
  const { data, failed, reload } = useMessResource<{ items: StockItem[] }>(endpoint);
  if (failed) return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
      <p role="alert" className="text-sm">Could not load kitchen stock.</p>
      <Button variant="outline" onClick={reload}><RefreshCw />Try again</Button>
    </Card>
  );
  if (!data) return (
    <div className="space-y-4" role="status" aria-label="Loading kitchen stock">
      <Skeleton className="h-10 w-48" /><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" />
    </div>
  );
  return <StockList initial={data.items} endpoint={endpoint} reload={reload} openExpenses={openExpenses} />;
}

function StockRow({ item, onChange }: { item: StockItem; onChange: (change: StockChange) => void }) {
  const status = stockStatus(item);
  const staple = staples.find((entry) => entry.name.toLowerCase() === item.name.toLowerCase());
  const Icon = staple?.icon ?? Package;
  return (
    <tr>
      <th scope="row">
        <div className="flex items-center gap-3">
          <span className={"stock-symbol " + (staple?.color ?? "bg-muted text-muted-foreground")}><Icon aria-hidden="true" /></span>
          <div>
            <p className="text-sm font-semibold tracking-tight text-foreground">{item.name}</p>
            <time className="mt-0.5 block text-xs font-normal tracking-normal" dateTime={item.updated_at}
              title={formatDateTimeInIndia(item.updated_at)}>Updated {formatDateInIndia(item.updated_at)}</time>
          </div>
        </div>
      </th>
      <td data-label="On hand"><strong className="font-semibold">{item.quantity}</strong> {item.unit}</td>
      <td data-label="Reorder at" className="text-muted-foreground">{item.reorder_at} {item.unit}</td>
      <td className="stock-state">
        <span data-stock={status}><span className="size-1.5 rounded-full bg-current" />{statuses[status].label}</span>
      </td>
      <td className="stock-actions">
        <div role="group" aria-label={item.name} className="flex items-center justify-end gap-2">
          <Button size="sm" variant="outline" className="text-primary" onClick={() => onChange({ action: "receive", item })}>
            <Plus />Receive
          </Button>
          <Button size="sm" variant="outline" disabled={!item.quantity} onClick={() => onChange({ action: "use", item })}>
            <Minus />Use
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" aria-label={"More actions for " + item.name}><Ellipsis /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => onChange({ action: "edit", item })}><Pencil className="size-4" />Edit item</DropdownMenuItem>
              <DropdownMenuItem className="text-destructive" onSelect={() => onChange({ action: "delete", item })}>
                <Trash2 className="size-4" />Delete item
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </td>
    </tr>
  );
}

function StockList({ initial, endpoint, reload, openExpenses }: {
  initial: StockItem[];
  endpoint: string;
  reload: () => void;
  openExpenses: () => void;
}) {
  const [items, setItems] = useState(initial);
  const [change, setChange] = useState<StockChange>();
  const [shopping, setShopping] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StockFilter>("all");
  const [sort, setSort] = useState<StockSort>("priority");
  const [page, setPage] = useState(1);
  const register = useRef<HTMLDivElement>(null);
  const { counts, visible } = stockDirectory(items, filter, search, sort);
  const pageNumber = Math.min(page, Math.max(1, Math.ceil(visible.length / pageSize)));
  const offset = (pageNumber - 1) * pageSize;
  const suggestions = staples.filter(({ name }) => !items.some((item) => item.name.toLowerCase() === name.toLowerCase()));
  const addItem = <Button onClick={() => setChange({ action: "add" })}><Plus />Add item</Button>;

  function reset() {
    setSearch("");
    setFilter("all");
    setPage(1);
  }

  return (
    <section aria-label="Kitchen stock" className="stock-workspace grid grid-cols-1 gap-4">
      {!items.length ? (
        <>
          <Card className="stock-welcome">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Kitchen stock</h2>
              <p className="mb-5 mt-2 max-w-[45ch] text-sm leading-relaxed text-muted-foreground">
                Track what’s on hand. Items go on your shopping list when they reach their reorder level.
              </p>
              {addItem}
            </div>
            <PantryArtwork />
          </Card>
          <div className="mt-1">
            <h3 className="text-base font-semibold tracking-tight">Quick add</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">Pick a staple, then enter how much you have.</p>
            <div className="stock-presets mt-3 grid gap-3">
              {suggestions.map(({ name, unit, icon: Icon, color }) => (
                <button type="button" key={name} aria-label={"Add " + name}
                  className="flex items-center gap-3 rounded-xl border bg-card p-4 text-left shadow-soft transition-colors hover:border-primary/40 hover:bg-accent/40"
                  onClick={() => setChange({ action: "add", template: { name, unit } })}>
                  <span className={"stock-symbol " + color}><Icon aria-hidden="true" /></span>
                  <span className="text-sm font-medium">{name}<small className="block text-xs font-normal text-muted-foreground">{unit}</small></span>
                  <Plus className="ml-auto size-4 shrink-0 text-primary" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <>
          <header className="stock-header flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight">Kitchen stock</h2>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setShopping(true)}>
                <ShoppingBasket />Shopping list
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs">{counts.low + counts.out}</span>
              </Button>
              {addItem}
            </div>
          </header>
          <Card role="group" aria-label="Filter stock by status" className="stock-filters grid overflow-hidden">
            {(["all", "in", "low", "out"] as const).map((id) => {
              const { label, icon: Icon } = statuses[id];
              return (
                <button type="button" key={id} aria-pressed={filter === id} onClick={() => {
                  setFilter(id); setPage(1);
                }}>
                  <span className="stock-symbol" data-stock={id}><Icon aria-hidden="true" /></span>
                  <span>{label}<strong>{counts[id]}</strong></span>
                </button>
              );
            })}
          </Card>
          <Card className="overflow-hidden" ref={register}>
            <div className="stock-tools flex flex-wrap items-center gap-2 p-4">
              <label className="relative mr-auto flex min-w-0 flex-1 items-center">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
                <Input type="search" aria-label="Search stock" placeholder="Search ingredients" className="h-10 pl-9"
                  value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
              </label>
              {suggestions.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="rounded-lg px-3 text-[13px]"><Zap />Quick add<ChevronDown /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {suggestions.map(({ name, unit, icon: Icon }) => (
                      <DropdownMenuItem key={name} onSelect={() => setChange({ action: "add", template: { name, unit } })}>
                        <Icon className="size-4" />{name}<span className="ml-auto pl-2 text-xs text-muted-foreground">{unit}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <label className="relative flex min-w-0 items-center">
                <ArrowUpDown aria-hidden="true" className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
                <select aria-label="Sort stock" value={sort} className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-input bg-card pl-9 pr-8 text-[13px] font-medium shadow-sm"
                  onChange={(event) => { setSort(event.target.value as StockSort); setPage(1); }}>
                  <option value="priority">Restock first</option>
                  <option value="name">Name A–Z</option>
                  <option value="recent">Last updated</option>
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 size-4 text-muted-foreground" />
              </label>
            </div>
            {visible.length ? (
              <table className="stock-register w-full table-fixed text-left" aria-label="Kitchen inventory">
                <thead>
                  <tr>
                    <th scope="col">Item</th><th scope="col">On hand</th><th scope="col">Reorder at</th>
                    <th scope="col">Status</th><th scope="col" className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.slice(offset, offset + pageSize).map((item) => (
                    <StockRow key={item.id} item={item} onChange={setChange} />
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="grid justify-items-center gap-2 border-t px-4 py-10 text-center text-sm">
                <Search className="size-5 text-muted-foreground" aria-hidden="true" />
                <p role="status" className="font-medium">{search.trim() ? "No matching ingredients" : "No items in this group"}</p>
                <Button variant="ghost" size="sm" className="text-primary" onClick={reset}>Show all items</Button>
              </div>
            )}
            {visible.length > pageSize && (
              <div className="border-t px-4">
                <ListPagination page={pageNumber} total={visible.length} pageSize={pageSize} label="Inventory pages"
                  onPageChange={(number) => { setPage(number); register.current?.scrollIntoView({ block: "start" }); }} />
              </div>
            )}
          </Card>
        </>
      )}
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        <Receipt className="mr-1.5 inline size-4" aria-hidden="true" />
        Record purchases in{" "}
        <button type="button" className="font-medium text-primary hover:underline" onClick={openExpenses}>Food/Mess expenses</button>.
      </p>
      {shopping && <StockShoppingList items={stockDirectory(items.filter(isLowStock)).visible}
        close={() => setShopping(false)} />}
      {change && <StockDialog change={change} endpoint={endpoint} close={() => setChange(undefined)} reload={reload}
        saved={(item) => {
          const other = items.filter((row) => row.id !== item.id);
          setItems(change.action === "delete" ? other : [...other, item]);
          if (change.action === "add") {
            reset();
            const position = stockDirectory([...other, item], "all", "", sort).visible.findIndex((row) => row.id === item.id);
            setPage(Math.floor(position / pageSize) + 1);
          }
          setChange(undefined);
        }} />}
    </section>
  );
}
