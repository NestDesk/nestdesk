export const CURRENT_EXPENSE_CATEGORIES = [
  "amenities",
  "electrical_repairs",
  "electricity_bills",
  "gas",
  "government_fees",
  "insurance",
  "internet",
  "mess_supplies",
  "maintenance_repairs",
  "miscellaneous",
  "painting",
  "pest_control",
  "plumbing",
  "carpenter",
  "property_tax",
  "repairs",
  "software_services",
  "staff_salary",
  "waste_management",
  "water",
] as const;

// Older properties may still have bills under the original schema's labels.
export const LEGACY_EXPENSE_CATEGORIES = [
  "electricity", "housekeeping_cleaning", "kitchen_supplies", "laundry_linen",
  "legal_professional", "maintenance_repair", "marketing", "property_supplies",
  "security_services", "software_saas", "transportation",
] as const;
export const EXPENSE_CATEGORIES = [...CURRENT_EXPENSE_CATEGORIES, ...LEGACY_EXPENSE_CATEGORIES] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export function getExpenseCategoryLabel(category: string | null | undefined) {
  if (!category) return "Category";

  return category
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export const EXPENSE_STATUSES = ["paid", "pending", "disputed"] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export const EXPENSE_STATUS_LABEL: Record<ExpenseStatus, string> = {
  paid: "Paid",
  pending: "Pending",
  disputed: "Disputed",
};

export const EXPENSE_PAYMENT_MODES = [
  "cash",
  "upi",
  "bank_transfer",
  "card",
  "other",
] as const;
export type ExpensePaymentMode = (typeof EXPENSE_PAYMENT_MODES)[number];

export const EXPENSE_PAYMENT_MODE_LABEL: Record<ExpensePaymentMode, string> = {
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank Transfer",
  card: "Card",
  other: "Other",
};

export const EXPENSE_RECURRING_FREQUENCIES = [
  "daily",
  "monthly",
  "quarterly",
  "yearly",
] as const;

export type ExpenseRecurringFrequency =
  (typeof EXPENSE_RECURRING_FREQUENCIES)[number];

export function nextRecurringDate(date: string, frequency: ExpenseRecurringFrequency) {
  const next = new Date(date + "T00:00:00Z");
  if (Number.isNaN(next.getTime())) return "";
  if (frequency === "daily") {
    next.setUTCDate(next.getUTCDate() + 1);
  } else {
    // Clamp month-end bills to the last valid day of the target month.
    const day = next.getUTCDate();
    const months = { monthly: 1, quarterly: 3, yearly: 12 };
    next.setUTCMonth(next.getUTCMonth() + months[frequency] + 1, 0);
    next.setUTCDate(Math.min(day, next.getUTCDate()));
  }
  return next.toISOString().slice(0, 10);
}

export type ExpenseRow = {
  id: string;
  hostel_id: string;
  hostel_name: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expense_date: string;
  status: ExpenseStatus;
  payment_mode: ExpensePaymentMode | null;
  vendor_name: string | null;
  bill_number: string | null;
  notes: string | null;
  is_recurring: boolean;
  recurring_frequency: ExpenseRecurringFrequency | null;
  next_due_date: string | null;
};

export type ExpenseDay = Pick<ExpenseRow,
  "hostel_id" | "hostel_name" | "category" | "expense_date" | "amount" | "status"
> & { count: number };

export type ExpenseTotals = Record<ExpenseStatus | "all", { amount: number; count: number }>;

export function emptyExpenseTotals(): ExpenseTotals {
  return {
    all: { amount: 0, count: 0 },
    paid: { amount: 0, count: 0 },
    pending: { amount: 0, count: 0 },
    disputed: { amount: 0, count: 0 },
  };
}

export function accumulateExpenses(
  totals: ExpenseTotals,
  rows: (Pick<ExpenseRow, "amount" | "status"> & { count?: number })[],
) {
  for (const row of rows) {
    for (const bucket of [totals.all, totals[row.status]]) {
      bucket.amount = (Math.round(bucket.amount * 100) + Math.round(row.amount * 100)) / 100;
      bucket.count += row.count ?? 1;
    }
  }
  return totals;
}

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });
export function formatExpenseAmount(amount: number) {
  return currency.format(amount);
}
