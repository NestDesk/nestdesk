import { useRef, useState } from "react";
import { CheckCircle2, Copy, Loader2, Pencil, Repeat, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatDateInIndia } from "../../lib/date";
import {
  EXPENSE_PAYMENT_MODES, EXPENSE_PAYMENT_MODE_LABEL, formatExpenseAmount,
  expenseMutationUrl, getExpenseCategoryLabel, type ExpenseRow,
} from "../../lib/expenses";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { ExpenseForm, type ExpenseDefaults, type ExpenseProperty, type NewExpense } from "./ExpenseForm";
import { ExpenseBadge } from "./ExpenseLedger";

type Action = "create" | "details" | "edit" | "copy" | "delete" | "pay";

const titles: Record<Action, string> = {
  create: "Add expense", edit: "Edit expense", copy: "Copy expense",
  details: "Expense details", delete: "Delete expense?", pay: "Mark as paid",
};

export function ExpenseDialog({ row, defaults, properties, onClose, onSaved }: {
  row?: ExpenseRow;
  defaults: ExpenseDefaults;
  properties: ExpenseProperty[];
  onClose: () => void;
  onSaved: (another: boolean, created?: NewExpense) => void;
}) {
  const [action, setAction] = useState<Action>(row ? "details" : "create");
  const [saving, setSaving] = useState(false);
  const [method, setMethod] = useState(row?.payment_mode ?? "cash");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDivElement>(null);
  const editing = action === "edit";
  const isForm = editing || action === "create" || action === "copy";

  function changeAction(next: Action) {
    setAction(next);
    setError("");
    requestAnimationFrame(() => {
      dialog.current?.scrollTo(0, 0);
      const target = next === "edit" || next === "copy" ? "#expense-amount" : "#expense-action-heading";
      dialog.current?.querySelector<HTMLElement>(target)?.focus();
    });
  }

  async function confirm() {
    if (!row || saving) return;
    const deleting = action === "delete";
    setSaving(true);
    setError("");
    try {
      const response = await fetch(expenseMutationUrl(defaults.group, row.id), deleting ? { method: "DELETE" } : {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "paid", payment_mode: method }),
      });
      if (!response.ok) {
        setError((await response.json()).error ?? "Could not update the expense. Try again.");
        return;
      }
      toast.success(deleting ? "Expense deleted." : "Expense marked as paid.");
      onSaved(false);
    } catch {
      setError("Could not confirm the change. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent ref={dialog} className="expense-dialog max-w-lg"
        onInteractOutside={(event) => { if (isForm || saving) event.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle tabIndex={-1} id="expense-action-heading" className="outline-none">{titles[action]}</DialogTitle>
        </DialogHeader>
        {isForm ? (
          <ExpenseForm row={row} editing={editing} defaults={defaults} properties={properties}
            saving={saving} onSaving={setSaving} onSaved={onSaved} />
        ) : row && (
          <>
            <div className="grid min-w-0 gap-2 rounded-xl border bg-muted/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-2xl font-semibold tracking-tight">{formatExpenseAmount(row.amount)}</strong>
                <ExpenseBadge status={row.status} />
              </div>
              <div>
                <p className="break-words font-medium">{row.title}</p>
                <p className="break-words text-sm text-muted-foreground">{row.hostel_name} · {formatDateInIndia(row.expense_date)}</p>
              </div>
            </div>

            {action === "details" ? (
              <>
                <dl className="grid min-w-0 grid-cols-2 gap-4 text-sm">
                  {[
                    ["Category", getExpenseCategoryLabel(row.category)],
                    ["Payment method", row.payment_mode ? EXPENSE_PAYMENT_MODE_LABEL[row.payment_mode] : "Not specified"],
                    ["Vendor", row.vendor_name], ["Bill number", row.bill_number],
                  ].map(([label, value]) => value && (
                    <div key={label} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="mt-1 break-words font-medium">{value}</dd>
                    </div>
                  ))}
                  {row.is_recurring && (
                    <div className="col-span-full">
                      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Repeat className="size-3.5" aria-hidden="true" />Recurring expense</dt>
                      <dd className="mt-1 font-medium"><span className="capitalize">{row.recurring_frequency}</span> · Next due {formatDateInIndia(row.next_due_date)}</dd>
                    </div>
                  )}
                  {row.notes && <div className="col-span-full">
                    <dt className="text-xs text-muted-foreground">Notes</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words">{row.notes}</dd>
                  </div>}
                </dl>
                <div className="dialog-actions grid gap-2">
                  {row.status !== "paid" && <Button type="button" onClick={() => changeAction("pay")}>
                    <CheckCircle2 aria-hidden="true" />Mark as paid
                  </Button>}
                  <div className="grid grid-cols-3 gap-2">
                    <Button size="sm" variant="outline" onClick={() => changeAction("edit")}><Pencil aria-hidden="true" />Edit</Button>
                    <Button size="sm" variant="outline" onClick={() => changeAction("copy")}><Copy aria-hidden="true" />Copy</Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => changeAction("delete")}><Trash2 aria-hidden="true" />Delete</Button>
                  </div>
                </div>
              </>
            ) : (
              <>
                {action === "delete" ? (
                  <p className="text-sm text-muted-foreground">
                    This removes the expense from your records and reports.
                    {row.is_recurring && " Future repeats will stop. Previous entries will stay in your records."}
                  </p>
                ) : (
                  <div className="expense-form">
                    <label>Payment method
                      <select value={method} onChange={(event) => setMethod(event.target.value as typeof method)}>
                        {EXPENSE_PAYMENT_MODES.map((value) => <option key={value} value={value}>{EXPENSE_PAYMENT_MODE_LABEL[value]}</option>)}
                      </select>
                    </label>
                    {row.is_recurring && <p className="mt-2 text-sm text-muted-foreground">Future repeats will also be recorded as paid.</p>}
                  </div>
                )}
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <div className="dialog-actions flex justify-end gap-2">
                  <Button variant="outline" disabled={saving} onClick={() => changeAction("details")}>Cancel</Button>
                  <Button variant={action === "delete" ? "destructive" : "default"} disabled={saving} onClick={confirm}>
                    {saving && <Loader2 aria-hidden="true" className="animate-spin" />}
                    {action === "delete" ? "Delete expense" : "Mark as paid"}
                  </Button>
                </div>
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
