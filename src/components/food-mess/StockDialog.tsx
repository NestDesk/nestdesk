"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, Loader2, ShoppingBasket } from "lucide-react";
import { toast } from "sonner";
import { adjustStock, isStockQuantity, maxStock, type StockItem } from "../../lib/mess-stock";
import { Button } from "../ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useReturnFocus,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

export type StockChange =
  | { action: "add"; item?: undefined; template?: Pick<StockItem, "name" | "unit"> }
  | { action: "edit" | "receive" | "use" | "delete"; item: StockItem };

const titles = {
  add: "Add item", edit: "Edit item", receive: "Receive stock", use: "Use stock", delete: "Delete item",
};
const commonUnits = ["kg", "g", "L", "ml", "pcs", "packs"];

function QuantityField({ label, name, unit, invalid, ...input }: {
  label: string;
  name: string;
  unit: string;
  invalid: boolean;
  defaultValue?: number;
  value?: string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  min?: number;
  max?: number;
}) {
  return (
    <Label className="grid min-w-0 gap-2">
      {label}
      <span className="flex min-w-0 items-center rounded-lg border border-input bg-card pr-3 shadow-sm focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-ring/50 has-[[aria-invalid=true]]:border-destructive">
        <Input type="number" inputMode="decimal" step={0.001} min={0} max={maxStock} required
          name={name} aria-label={label} aria-invalid={invalid} aria-describedby={invalid ? "stock-error" : undefined}
          className="flex-1 border-0 bg-transparent pr-1 font-medium tabular-nums shadow-none focus-visible:!outline-none focus-visible:!shadow-none"
          onFocus={(event) => event.currentTarget.select()} {...input} />
        <span className="max-w-[48%] shrink-0 truncate text-sm font-normal text-muted-foreground" title={unit}>{unit}</span>
      </span>
    </Label>
  );
}

export function StockDialog({ change, endpoint, close, saved, reload }: {
  change: StockChange;
  endpoint: string;
  close: () => void;
  saved: (item: StockItem) => void;
  reload: () => void;
}) {
  const { action, item } = change;
  const template = change.action === "add" ? change.template : undefined;
  const [unit, setUnit] = useState(item?.unit ?? template?.unit ?? "kg");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ field?: string; message: string }>();
  const [amount, setAmount] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const focus = useReturnFocus();
  const adjusting = action === "receive" || action === "use";
  const next = adjusting && amount ? adjustStock(item.quantity, action, Number(amount)) : null;
  const amountError = adjusting && amount && next === null
    ? action === "use" && Number(amount) > item.quantity
      ? `Only ${item.quantity} ${item.unit} available. Enter a smaller quantity.`
      : Number(amount) + item.quantity > maxStock && action === "receive"
        ? "This would exceed the stock limit. Enter a smaller quantity."
        : "Enter a positive quantity with up to 3 decimal places."
    : "";

  function invalid(field: string, message: string) {
    setError({ field, message });
    // On a duplicate-name response the fieldset is still disabled until React commits.
    requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    const version = item && { id: item.id, updated_at: item.updated_at };
    const name = String(fields.get("name") ?? "").trim();
    const quantity = Number(fields.get("quantity"));
    const reorder_at = Number(fields.get("reorder_at"));
    if (action === "add" || action === "edit") {
      if (!name) return invalid("name", "Enter an item name, such as Rice.");
      if (!unit.trim()) return invalid("unit", "Choose a unit or enter your own.");
      if (!fields.get("quantity") || !isStockQuantity(quantity)) {
        return invalid("quantity", "Enter the quantity on hand, using 0 or more and up to 3 decimal places.");
      }
      if (!fields.get("reorder_at") || !isStockQuantity(reorder_at)) {
        return invalid("reorder_at", "Enter a reorder level of 0 or more, with up to 3 decimal places.");
      }
    } else if (adjusting && next === null) {
      return invalid("amount", amountError || `Enter the quantity in ${item.unit}.`);
    }
    const payload = adjusting
      ? { current: item.quantity, amount: Number(amount) }
      : action === "delete" ? {} : { details: { name, unit: unit.trim(), quantity, reorder_at } };
    setError(undefined);
    setSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...version, ...payload }),
      });
      const result = await response.json();
      if (response.status === 412) {
        toast.error(result.error);
        reload();
      } else if (response.status === 409) {
        invalid("name", "That item already exists. Use Receive to add more or enter another name.");
      } else if (!response.ok) {
        setError({ message: result.error ?? "Could not save kitchen stock." });
      } else {
        saved(result.item);
        toast.success(action === "delete" ? "Item deleted." : "Kitchen stock updated.");
      }
    } catch {
      setError({ message: "Could not save. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) close(); }}>
      <DialogContent className="max-w-md [overflow-wrap:anywhere]" onCloseAutoFocus={focus.onCloseAutoFocus}
        onOpenAutoFocus={(event) => {
          focus.onOpenAutoFocus();
          const field = template ? "quantity" : adjusting ? "amount" : action === "delete" ? "cancel" : "name";
          const target = form.current?.querySelector<HTMLElement>(`[name="${field}"]`);
          if (target) { event.preventDefault(); target.focus(); }
        }}>
        <DialogHeader>
          <DialogTitle>{titles[action]}{action === "delete" && "?"}</DialogTitle>
          <DialogDescription>
            {action === "delete" ? `Remove ${item.name} and its remaining ${item.quantity} ${item.unit} from stock? This cannot be undone.`
              : adjusting ? item.name
              : "Choose a common unit or type your own."}
          </DialogDescription>
        </DialogHeader>
        <form ref={form} noValidate onSubmit={submit} onInput={() => setError(undefined)} className="grid min-w-0 gap-4">
          {(action === "add" || action === "edit") && (
            <fieldset disabled={saving} className="grid min-w-0 gap-4">
              <div className="grid grid-cols-[minmax(0,2fr)_minmax(5rem,1fr)] gap-3">
                <Label className="grid min-w-0 gap-2">Item name
                  <Input name="name" required maxLength={100} defaultValue={item?.name ?? template?.name}
                    aria-invalid={error?.field === "name"} aria-describedby={error?.field === "name" ? "stock-error" : undefined}
                    placeholder="e.g. Rice" />
                </Label>
                <Label className="grid min-w-0 gap-2">Unit
                  <Input name="unit" required maxLength={20} value={unit} aria-invalid={error?.field === "unit"}
                    aria-describedby={error?.field === "unit" ? "stock-error" : undefined}
                    onFocus={(event) => event.currentTarget.select()} onChange={(event) => setUnit(event.target.value)} />
                </Label>
              </div>
              <div role="group" aria-label="Common units" className="-mt-2 grid grid-cols-6 gap-1">
                {commonUnits.map((value) => (
                  <Button key={value} type="button" variant="outline" size="sm" aria-pressed={value === unit}
                    className="min-w-0 px-0 text-xs shadow-none aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-primary"
                    onClick={() => { setUnit(value); setError(undefined); }}>{value}</Button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <QuantityField label="On hand" name="quantity" unit={unit} invalid={error?.field === "quantity"}
                  defaultValue={item?.quantity ?? 0} />
                <QuantityField label="Reorder level" name="reorder_at" unit={unit} invalid={error?.field === "reorder_at"}
                  defaultValue={item?.reorder_at ?? 0} />
              </div>
              <p className="flex items-start gap-2 text-[13px] leading-5 text-muted-foreground">
                <ShoppingBasket aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {item && unit.trim() !== item.unit
                  ? "Changing the unit won’t convert quantities. Update both numbers to match."
                  : "This item goes on your shopping list at or below the reorder level."}
              </p>
            </fieldset>
          )}
          {adjusting && (
            <fieldset disabled={saving} className="grid min-w-0 gap-4">
              <QuantityField label={action === "use" ? "Quantity used" : "Quantity received"}
                name="amount" unit={item.unit} min={0.001} max={action === "use" ? item.quantity : maxStock}
                invalid={!!amountError || error?.field === "amount"} value={amount} onChange={(event) => setAmount(event.target.value)} />
              <div role="status" className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl bg-muted/60 p-4 text-xs text-muted-foreground">
                <div>On hand<strong className="mt-1 block text-base font-semibold tabular-nums text-foreground">{item.quantity} {item.unit}</strong></div>
                <ArrowRight className="size-4" aria-hidden="true" />
                <div>New balance<strong className="mt-1 block text-base font-semibold tabular-nums text-primary">{next === null ? "—" : next + " " + item.unit}</strong></div>
              </div>
            </fieldset>
          )}
          {(amountError || error) && <p id="stock-error" role="alert" className="text-sm text-destructive">{amountError || error?.message}</p>}
          <DialogFooter className="dialog-actions flex-row">
            <Button type="button" name="cancel" variant="outline" disabled={saving} onClick={close}>Cancel</Button>
            <Button type="submit" variant={action === "delete" ? "destructive" : "default"} disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}{action === "edit" ? "Save changes" : titles[action]}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
