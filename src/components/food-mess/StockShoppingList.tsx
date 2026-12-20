"use client";

import { useState, type FormEvent } from "react";
import { Check, Copy, ShoppingBasket } from "lucide-react";
import { toast } from "sonner";
import { maxStock, type StockItem } from "../../lib/mess-stock";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";

export function StockShoppingList({ items, close }: { items: StockItem[]; close: () => void }) {
  const [selected, setSelected] = useState(() => new Set(items.map((item) => item.id)));
  const [fallback, setFallback] = useState("");

  async function copy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const list = items.filter((item) => selected.has(item.id)).map((item) => {
      const buy = form.get(item.id);
      const detail = buy ? "Buy " + buy + " " + item.unit
        : item.quantity + " " + item.unit + " left (reorder at " + item.reorder_at + " " + item.unit + ")";
      return item.name + ": " + detail;
    }).join("\n");
    try {
      await navigator.clipboard.writeText(list);
      toast.success("Shopping list copied.");
      close();
    } catch {
      setFallback(list);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingBasket className="size-5 text-primary" aria-hidden="true" /> Shopping list
          </DialogTitle>
          <DialogDescription>
            {items.length ? "Choose what to buy and optionally enter quantities. Copying the list won’t change your stock."
              : "All items are above their reorder levels. Low and out-of-stock items will appear here."}
          </DialogDescription>
        </DialogHeader>
        {items.length > 0 ? (
          <form onSubmit={copy} onChange={() => setFallback("")} className="grid min-w-0">
            <div className="flex items-center justify-between gap-2 pb-2 text-xs font-medium text-muted-foreground">
              <button type="button" className="min-h-8 text-primary hover:underline" onClick={() => {
                setSelected(new Set(selected.size === items.length ? [] : items.map((item) => item.id)));
                setFallback("");
              }}>{selected.size === items.length ? "Deselect all" : "Select all"}</button>
              <span>Quantity to buy</span>
            </div>
            <ul className="divide-y border-y">
              {items.map((item) => (
                <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_6.25rem] items-center gap-2 py-3">
                  <label className="flex min-w-0 cursor-pointer items-center gap-3 text-sm">
                    <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={selected.has(item.id)}
                      onChange={(event) => {
                        const next = new Set(selected);
                        if (event.target.checked) next.add(item.id);
                        else next.delete(item.id);
                        setSelected(next);
                      }} />
                    <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
                      {item.name}
                      <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                        {item.quantity ? item.quantity + " " + item.unit + " left" : "Out of stock"} · Reorder at {item.reorder_at} {item.unit}
                      </span>
                    </span>
                  </label>
                  <Input type="number" name={item.id} min={0.001} max={maxStock} step="0.001" inputMode="decimal"
                    aria-label={"Quantity to buy for " + item.name + " (" + item.unit + ")"} placeholder={item.unit}
                    disabled={!selected.has(item.id)} className="h-10 px-2" />
                </li>
              ))}
            </ul>
            {fallback && (
              <label className="mt-3 grid gap-1 text-sm">
                Clipboard unavailable. Select and copy your list below.
                <textarea className="rounded-lg border bg-background p-2" readOnly rows={4} value={fallback}
                  onFocus={(event) => event.currentTarget.select()} />
              </label>
            )}
            <div className="dialog-actions flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] text-muted-foreground" role="status">{selected.size} of {items.length} selected</span>
              <Button type="submit" disabled={!selected.size}><Copy />Copy list</Button>
            </div>
          </form>
        ) : <Button variant="outline" onClick={close}><Check />Done</Button>}
      </DialogContent>
    </Dialog>
  );
}
