import type { NextRequest } from "next/server";
import { accumulateExpenses, emptyExpenseTotals } from "../../../../lib/expenses";
import { addMoney } from "../../../../lib/reports/portfolio";
import { reportRequest, type ReportScope } from "../../../../lib/reports/scope";
import { readAllPages, readPages } from "../../../../lib/supabase/read-all-pages";

export function GET(req: NextRequest) {
  const view = req.nextUrl.searchParams.get("view");
  return reportRequest(req, (scope) => loadReport(scope, view), { includesExpenseDetails: view !== "summary" });
}

async function loadReport(
  { admin, ownerId, scopedIds, hostelNameMap, startDate, endDate }: ReportScope, view: string | null,
) {
  if (!scopedIds.length) {
    return { kpis: { totalExpenses: 0, paidExpenses: 0, pendingExpenses: 0, disputedExpenses: 0 }, chart: [], table: [] };
  }

  async function loadRows() {
    const query = admin.from("expenses")
      .select("id, hostel_id, title, category, amount, expense_date, status, payment_mode, vendor_name, bill_number, notes")
      .eq("owner_id", ownerId).is("deleted_at", null).in("hostel_id", scopedIds)
      .gte("expense_date", startDate).lte("expense_date", endDate)
      .order("expense_date", { ascending: false }).order("id");
    const expenses = await readAllPages((from, to) => query.range(from, to));
    return expenses.map((row) => ({
      ...row,
      category: row.category ?? "miscellaneous",
      hostel_name: hostelNameMap.get(row.hostel_id) ?? "—",
      amount: Number(row.amount ?? 0),
    }));
  }
  async function loadSnapshot() {
    const query = admin.from("expenses").select("expense_date, status, amount")
      .eq("owner_id", ownerId).in("hostel_id", scopedIds).is("deleted_at", null)
      .gte("expense_date", startDate).lte("expense_date", endDate).order("id");

    const monthly = new Map<string, number>();
    const totals = emptyExpenseTotals();
    for await (const rows of readPages((from, to) => query.range(from, to))) {
      accumulateExpenses(totals, rows);
      for (const row of rows) {
        const month = row.expense_date.slice(0, 7);
        monthly.set(month, addMoney(monthly.get(month) ?? 0, row.amount));
      }
    }
    return {
      kpis: {
        totalExpenses: totals.all.amount, paidExpenses: totals.paid.amount,
        pendingExpenses: totals.pending.amount, disputedExpenses: totals.disputed.amount,
      },
      chart: [...monthly.entries()].sort(([left], [right]) => left.localeCompare(right))
        .map(([month, amount]) => ({ month, amount })),
    };
  }

  const [snapshot, table] = await Promise.all([
    view === "rows" ? null : loadSnapshot(),
    view === "summary" ? [] : loadRows(),
  ]);
  return { ...snapshot, table };
}
