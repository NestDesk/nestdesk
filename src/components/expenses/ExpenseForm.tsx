import { useRef, useState, type FormEvent } from "react";
import { ChevronDown, Loader2, NotebookPen, Repeat } from "lucide-react";
import { toast } from "sonner";
import { toIndianDateString } from "../../lib/date";
import {
  expenseGroups, expenseMutationUrl, EXPENSE_PAYMENT_MODES, EXPENSE_PAYMENT_MODE_LABEL, EXPENSE_RECURRING_FREQUENCIES,
  EXPENSE_STATUSES, EXPENSE_STATUS_LABEL, formatExpenseAmount, getExpenseCategoryLabel, nextRecurringDate,
  type ExpenseCategory, type ExpenseGroup, type ExpensePaymentMode, type ExpenseRecurringFrequency, type ExpenseRow,
} from "../../lib/expenses";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ExpenseIcon } from "./ExpenseLedger";

export type ExpenseProperty = { id: string; name: string; location: string | null };

export type NewExpense = Pick<ExpenseRow, "hostel_id" | "expense_date" | "category" | "status" | "is_recurring">;

export type ExpenseDefaults = {
  group: ExpenseGroup;
  property: string;
  category: ExpenseCategory | "";
  recurring: boolean;
};

const shortcuts = {
  property: [
    ["electricity_bills", "Electricity"], ["internet", "Internet"], ["staff_salary", "Salary"],
    ["water", "Water"], ["repairs", "Repairs"],
  ],
  mess: [
    ["mess_groceries", "Groceries"], ["mess_fuel", "Fuel"], ["mess_staff", "Staff"],
    ["mess_catering", "Catering"], ["mess_supplies", "Supplies"],
  ],
} as const;

function newDraft(defaults: ExpenseDefaults, row?: ExpenseRow, edit = false) {
  const expense_date = edit && row ? row.expense_date : toIndianDateString();
  const recurring_frequency = (edit && row?.recurring_frequency) || "monthly";
  const payment_mode: ExpensePaymentMode | "" = row ? row.payment_mode ?? "" : "cash";
  return {
    hostel_id: row?.hostel_id ?? defaults.property,
    title: row?.title ?? "",
    category: row && (edit || expenseGroups[defaults.group].current.includes(row.category)) ? row.category : defaults.category,
    amount: row ? String(row.amount) : "",
    expense_date,
    status: row?.status ?? "paid",
    payment_mode,
    vendor_name: row?.vendor_name ?? "",
    bill_number: edit ? row?.bill_number ?? "" : "",
    notes: edit ? row?.notes ?? "" : "",
    is_recurring: edit && row ? row.is_recurring : !row && defaults.recurring,
    recurring_frequency,
    next_due_date: (edit && row?.next_due_date) || nextRecurringDate(expense_date, recurring_frequency),
  };
}

export function ExpenseForm({ row, editing, defaults, properties, saving, onSaving, onSaved }: {
  row?: ExpenseRow;
  editing: boolean;
  defaults: ExpenseDefaults;
  properties: ExpenseProperty[];
  saving: boolean;
  onSaving: (saving: boolean) => void;
  onSaved: (another: boolean, created?: NewExpense) => void;
}) {
  const [draft, setDraft] = useState(() => newDraft(defaults, row, editing));
  const categories = expenseGroups[defaults.group];
  const [error, setError] = useState("");
  const amountRef = useRef<HTMLInputElement>(null);
  const [details, setDetails] = useState(Boolean(draft.vendor_name || draft.bill_number || draft.notes));

  function update(patch: Partial<typeof draft>) {
    setDraft((previous) => ({ ...previous, ...patch }));
    setError("");
  }

  function changeSchedule(expense_date: string, recurring_frequency: ExpenseRecurringFrequency) {
    update({ expense_date, recurring_frequency, next_due_date: nextRecurringDate(expense_date, recurring_frequency) });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const another = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "another";
    if (!draft.category) return;
    const amount = Number(draft.amount);
    const title = draft.title.trim() || getExpenseCategoryLabel(draft.category);
    if (title.length < 2) {
      setError("Use at least two characters for the title, or leave it blank.");
      event.currentTarget.querySelector<HTMLInputElement>("#expense-title")?.focus();
      return;
    }

    const payload = {
      ...draft,
      hostel_id: editing ? undefined : draft.hostel_id,
      title,
      amount,
      payment_mode: draft.payment_mode || null,
      recurring_frequency: draft.is_recurring ? draft.recurring_frequency : null,
      next_due_date: draft.is_recurring ? draft.next_due_date : null,
    };

    setError("");
    onSaving(true);
    try {
      const response = await fetch(expenseMutationUrl(defaults.group, editing ? row?.id : undefined), {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const result = await response.json();
        setError(result.error ?? "Could not save the expense. Try again.");
        return;
      }
      toast.success(title + " · " + formatExpenseAmount(amount) + (editing ? " updated." : " added."));
      if (another) {
        setDraft({
          ...newDraft(defaults),
          hostel_id: draft.hostel_id,
          expense_date: draft.expense_date,
          payment_mode: draft.payment_mode || "cash",
          next_due_date: nextRecurringDate(draft.expense_date, "monthly"),
        });
        setDetails(false);
        requestAnimationFrame(() => amountRef.current?.focus());
      }
      onSaved(another, editing ? undefined : { ...draft, category: draft.category });
    } catch {
      setError("Could not confirm the save. Check your expenses before trying again.");
    } finally {
      onSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="expense-form">
      <fieldset disabled={saving} className="grid min-w-0 gap-3.5">
        <div className="expense-pair">
          <label>Amount (₹)
            <Input ref={amountRef} id="expense-amount" className="expense-money" required type="number"
              min="0.01" max="9999999" step="0.01" inputMode="decimal" placeholder="0.00"
              value={draft.amount} onChange={(event) => update({ amount: event.target.value })} />
          </label>
          <label>Expense date
            <Input type="date" required value={draft.expense_date}
              onChange={(event) => changeSchedule(event.target.value, draft.recurring_frequency)} />
          </label>
        </div>

        <div className="grid min-w-0 gap-2">
          <label>Category
            <select required value={draft.category}
              onChange={(event) => update({ category: event.target.value as ExpenseCategory })}>
              <option value="" disabled>Choose a category</option>
              {draft.category && categories.legacy.includes(draft.category) && (
                <option value={draft.category}>{getExpenseCategoryLabel(draft.category)}</option>
              )}
              {categories.current.map((category) => (
                <option value={category} key={category}>{getExpenseCategoryLabel(category)}</option>
              ))}
            </select>
          </label>
          <div className="expense-shortcuts" role="group" aria-label="Common categories">
            {shortcuts[defaults.group].map(([category, label]) => (
              <button type="button" key={category} aria-pressed={draft.category === category}
                onClick={() => update({ category })}>
                <ExpenseIcon category={category} />{label}
              </button>
            ))}
          </div>
        </div>
        <label><span>Expense title <small>Optional</small></span>
          <Input id="expense-title" maxLength={160} value={draft.title}
            placeholder={draft.category ? getExpenseCategoryLabel(draft.category) : "Defaults to the category name"}
            onChange={(event) => update({ title: event.target.value })} />
        </label>

        <div className="expense-pair">
          <label>Property
            <select required disabled={editing || properties.length === 1} value={draft.hostel_id}
              onChange={(event) => update({ hostel_id: event.target.value })}>
              <option value="" disabled>Choose property</option>
              {properties.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>Payment method
            <select value={draft.payment_mode} onChange={(event) => update({ payment_mode: event.target.value as ExpensePaymentMode | "" })}>
              <option value="">Not specified</option>
              {EXPENSE_PAYMENT_MODES.map((mode) => <option key={mode} value={mode}>{EXPENSE_PAYMENT_MODE_LABEL[mode]}</option>)}
            </select>
          </label>
        </div>
        <fieldset>
          <legend>Payment status</legend>
          <div className="expense-choices">
            {EXPENSE_STATUSES.map((status) => (
              <label key={status}>
                <input type="radio" className="sr-only" name="status" checked={draft.status === status}
                  value={status} onChange={() => update({
                    status,
                    payment_mode: status === "pending" && draft.payment_mode === "cash" && !editing ? "" : draft.payment_mode,
                  })} />
                {EXPENSE_STATUS_LABEL[status]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="divide-y border-t">
          <label className="expense-repeat">
            <Repeat aria-hidden="true" />Recurring expense
            <input type="checkbox" checked={draft.is_recurring} onChange={(event) => update({ is_recurring: event.target.checked })} />
          </label>
          {draft.is_recurring && (
            <div className="space-y-2 pb-3 pt-2.5">
              <div className="expense-pair">
                <label>Frequency
                  <select value={draft.recurring_frequency} onChange={(event) =>
                    changeSchedule(draft.expense_date, event.target.value as ExpenseRecurringFrequency)}>
                    {EXPENSE_RECURRING_FREQUENCIES.map((frequency) => (
                      <option key={frequency} value={frequency}>{frequency[0].toUpperCase() + frequency.slice(1)}</option>
                    ))}
                  </select>
                </label>
                <label>Next due date
                  <Input type="date" required min={nextRecurringDate(draft.expense_date, "daily")} value={draft.next_due_date}
                    onChange={(event) => update({ next_due_date: event.target.value })} />
                </label>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Each repeat creates a new expense with the same amount and status. No money is transferred.
              </p>
              {draft.next_due_date && draft.next_due_date <= toIndianDateString() && (
                <p role="status" className="text-xs font-medium text-warning">
                  Saving will also record repeats from this due date through today.
                </p>
              )}
            </div>
          )}

          <button className="expense-more" type="button" aria-expanded={details} aria-controls="expense-extras" onClick={() => setDetails(!details)}>
            <NotebookPen aria-hidden="true" />Vendor, bill number &amp; notes<ChevronDown aria-hidden="true" />
          </button>
          <div id="expense-extras" hidden={!details} className="space-y-3 pt-3">
            <div className="expense-pair">
              <label>Vendor
                <Input maxLength={120} value={draft.vendor_name} onChange={(event) => update({ vendor_name: event.target.value })} />
              </label>
              <label>Bill number
                <Input maxLength={80} value={draft.bill_number} onChange={(event) => update({ bill_number: event.target.value })} />
              </label>
            </div>
            <label>Notes
              <textarea rows={2} maxLength={1000} value={draft.notes} onChange={(event) => update({ notes: event.target.value })} />
            </label>
          </div>
        </div>
      </fieldset>

      <div className="dialog-actions">
        {error && <p className="mb-2 text-sm text-destructive" role="alert">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={saving} className="flex-1">
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            {editing ? "Save changes" : "Save expense"}
          </Button>
          {!editing && <Button type="submit" variant="outline" value="another" disabled={saving}>Save &amp; add another</Button>}
        </div>
      </div>
    </form>
  );
}
