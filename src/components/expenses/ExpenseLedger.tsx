import {
  AlertCircle, Building2, CheckCircle2, ChevronRight, Clock3, Droplets,
  ChefHat, Flame, Hammer, Landmark, PaintRoller, Receipt, Repeat, ShieldCheck, ShoppingBasket, ShoppingCart, Utensils,
  SprayCan, Users, WalletCards, Wifi, Wrench, Zap, type LucideIcon,
} from "lucide-react";
import {
  EXPENSE_PAYMENT_MODE_LABEL, EXPENSE_STATUS_LABEL, formatExpenseAmount, getExpenseCategoryLabel,
  type ExpenseCategory, type ExpenseRow, type ExpenseStatus, type ExpenseTotals,
} from "../../lib/expenses";
import { formatDateInIndia } from "../../lib/date";
import { getStatusChipClass } from "../../lib/status-theme";
import { Metric } from "../ui/motion";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";

const categoryIcons: Partial<Record<ExpenseCategory, LucideIcon>> = {
  electricity_bills: Zap, electrical_repairs: Zap, water: Droplets, plumbing: Droplets, gas: Flame,
  internet: Wifi, software_services: Wifi, staff_salary: Users, mess_supplies: ShoppingBasket,
  mess_groceries: ShoppingCart, mess_fuel: Flame, mess_staff: ChefHat, mess_catering: Utensils, kitchen_supplies: ShoppingBasket,
  maintenance_repairs: Wrench, repairs: Wrench, carpenter: Hammer, insurance: ShieldCheck,
  pest_control: SprayCan, painting: PaintRoller, property_tax: Building2, government_fees: Landmark,
};

export function ExpenseIcon({ category }: { category: ExpenseCategory }) {
  const Icon = categoryIcons[category] ?? Receipt;
  return <Icon aria-hidden="true" />;
}

export function ExpenseBadge({ status }: { status: ExpenseStatus }) {
  return <Badge className={"w-fit border-0 px-2 py-0.5 text-xs font-medium " + getStatusChipClass(status)}>
    {EXPENSE_STATUS_LABEL[status]}
  </Badge>;
}

const metrics = [
  { id: "all", label: "Total expenses", icon: WalletCards, color: "text-primary" },
  { id: "paid", label: "Paid", icon: CheckCircle2, color: "text-success" },
  { id: "pending", label: "Pending", icon: Clock3, color: "text-warning" },
  { id: "disputed", label: "Disputed", icon: AlertCircle, color: "text-destructive" },
] as const;

export type StatusFilter = "all" | ExpenseStatus;

export function ExpenseMetrics({ totals, status, onChange }: {
  totals?: ExpenseTotals;
  status: StatusFilter;
  onChange: (status: StatusFilter) => void;
}) {
  return (
    <div className="expense-metrics expense-sheet" role="group" aria-label="Filter expenses by status">
      {metrics.map(({ id, label, icon: Icon, color }) => (
        <button type="button" key={id} onClick={() => onChange(id)} aria-pressed={status === id}>
          <span><Icon className={color} aria-hidden="true" />{label}
            {totals && <small>{totals[id].count}<span className="sr-only">{totals[id].count === 1 ? " record" : " records"}</span></small>}
          </span>
          <strong>{totals ? <Metric value={formatExpenseAmount(totals[id].amount)} /> : <Skeleton className="block h-6 w-14" />}</strong>
        </button>
      ))}
    </div>
  );
}

export const expenseSorts = [
  { id: "expense_date", desc: true, label: "Newest first" },
  { id: "expense_date", desc: false, label: "Oldest first" },
  { id: "amount", desc: true, label: "Highest amount" },
  { id: "amount", desc: false, label: "Lowest amount" },
  { id: "title", desc: false, label: "Title (A–Z)" },
  { id: "title", desc: true, label: "Title (Z–A)" },
  { id: "status", desc: false, label: "Status (A–Z)" },
  { id: "status", desc: true, label: "Status (Z–A)" },
];

export const recurringSorts = [
  { id: "next_due_date", desc: false, label: "Next due first" },
  { id: "next_due_date", desc: true, label: "Furthest due first" },
  ...expenseSorts.slice(2),
];

export function ExpenseLedger({ rows, recurring, sort, onOpen }: {
  rows: ExpenseRow[];
  recurring: boolean;
  sort: (typeof expenseSorts)[number];
  onOpen: (row: ExpenseRow) => void;
}) {
  function direction(column: string) {
    return sort.id === column ? sort.desc ? "descending" : "ascending" : undefined;
  }

  return (
    <div className="expense-sheet expense-ledger">
      <table>
        <caption className="sr-only">{recurring ? "Recurring expenses" : "Expenses"}, sorted by {sort.label}</caption>
        <thead>
          <tr>
            <th scope="col" aria-sort={direction("title")}>Expense</th>
            <th scope="col">Property</th>
            <th scope="col" aria-sort={direction(recurring ? "next_due_date" : "expense_date")}>{recurring ? "Next due" : "Date"}</th>
            <th scope="col">{recurring ? "Frequency" : "Method"}</th>
            <th scope="col" aria-sort={direction("status")}>Status</th>
            <th scope="col" aria-sort={direction("amount")} className="text-right">Amount</th>
            <th scope="col"><span className="sr-only">Details</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const category = getExpenseCategoryLabel(row.category);
            const date = formatDateInIndia(recurring ? row.next_due_date : row.expense_date);
            const amount = formatExpenseAmount(row.amount);
            return (
              <tr key={row.id}>
                <th scope="row">
                  <div className="expense-name">
                    <span className="expense-symbol" data-category={row.category}><ExpenseIcon category={row.category} /></span>
                    <div>
                      {row.title}
                      {!recurring && row.is_recurring && <span className="ml-1 inline-flex align-middle text-primary">
                        <Repeat aria-hidden="true" className="size-3.5" /><span className="sr-only">Recurring</span>
                      </span>}
                      {(row.title !== category || recurring) && (
                        <small>
                          {row.title !== category && category}
                          {recurring && <span className="expense-frequency capitalize">
                            {row.title !== category && " · "}{row.recurring_frequency}
                          </span>}
                        </small>
                      )}
                    </div>
                  </div>
                </th>
                <td className="expense-property">{row.hostel_name}</td>
                <td className="expense-date">{recurring && <span>Next: </span>}{date}</td>
                <td className="expense-method">{recurring
                  ? <span className="capitalize">{row.recurring_frequency}</span>
                  : row.payment_mode ? EXPENSE_PAYMENT_MODE_LABEL[row.payment_mode] : "—"}</td>
                <td className="expense-status"><ExpenseBadge status={row.status} /></td>
                <td className="expense-amount">{amount}</td>
                <td className="expense-details">
                  <button type="button" onClick={() => onOpen(row)}
                    aria-label={`View ${row.title}, ${row.hostel_name}, ${date}, ${amount}`}>
                    <ChevronRight aria-hidden="true" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ExpenseSkeleton() {
  return (
    <div className="expense-sheet divide-y" role="status" aria-label="Loading expenses">
      {[0, 1, 2, 3, 4].map((index) => (
        <div key={index} className="flex items-center gap-3 p-3">
          <Skeleton className="size-9" />
          <Skeleton className="mr-auto h-4 w-1/3" />
          <Skeleton className="h-4 w-1/6" />
          <Skeleton className="h-4 w-1/6" />
        </div>
      ))}
    </div>
  );
}
