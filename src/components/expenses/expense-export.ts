import {
  EXPENSE_PAYMENT_MODE_LABEL, EXPENSE_STATUS_LABEL, getExpenseCategoryLabel, type ExpenseRow,
} from "../../lib/expenses";
import { exportToCSV } from "../../lib/reports/exportUtils";
import { toIndianDateString } from "../../lib/date";

export async function exportExpenses(query: string) {
  const params = new URLSearchParams(query);
  params.delete("metrics");
  params.set("limit", "100");
  const rows: ExpenseRow[] = [];
  let total;
  do {
    params.set("offset", String(rows.length));
    const response = await fetch("/api/expenses?" + params, { cache: "no-store" });
    if (!response.ok) throw new Error("Could not export expenses.");
    const batch: { total: number; expenses: ExpenseRow[] } = await response.json();
    if (!batch.expenses.length) throw new Error("No expenses returned.");
    total = batch.total;
    rows.push(...batch.expenses);
  } while (rows.length < total);

  const prefix = params.get("category_group") === "mess" ? "mess-" : "";
  const filename = prefix + (params.has("recurring") ? "recurring-" : "") + "expenses-" + toIndianDateString() + ".csv";
  await exportToCSV(rows.map((row) => ({
    Date: row.expense_date, Expense: row.title, Property: row.hostel_name,
    Category: getExpenseCategoryLabel(row.category), "Amount (INR)": row.amount,
    Status: EXPENSE_STATUS_LABEL[row.status], Method: row.payment_mode && EXPENSE_PAYMENT_MODE_LABEL[row.payment_mode],
    Vendor: row.vendor_name, "Bill number": row.bill_number, Notes: row.notes,
    Frequency: row.recurring_frequency, "Next due": row.next_due_date,
  })), filename);
}
