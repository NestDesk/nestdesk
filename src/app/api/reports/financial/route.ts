import type { NextRequest } from "next/server";
import { loadDues, loadResidents } from "../../../../lib/reports/loaders";
import { addMoney, summarizeDues } from "../../../../lib/reports/portfolio";
import { reportRequest, type ReportScope } from "../../../../lib/reports/scope";
import { readAllPages, readPages } from "../../../../lib/supabase/read-all-pages";

export function GET(req: NextRequest) {
  return reportRequest(req, (scope) => loadReport(scope, req.nextUrl.searchParams.get("view")));
}

async function loadReport(scope: ReportScope, view: string | null) {
  const { admin, ownerId, scopedIds, hostelNameMap, startDate, endDate } = scope;
  if (!scopedIds.length) {
    return { kpis: { totalCollected: 0, totalExpenses: 0, netOperatingIncome: 0, outstandingDues: 0 }, chart: [], table: [] };
  }

  async function loadRows() {
    const query = admin.from("payments")
      .select("id, hostel_id, amount, month, billing_start, billing_end, status, method, paid_on, receipt_number, tenants(full_name, rooms(hostel_id, room_number))")
      .in("hostel_id", scopedIds).eq("tenants.owner_id", ownerId)
      .gte("paid_on", startDate).lte("paid_on", endDate)
      .order("paid_on", { ascending: false }).order("id");
    const payments = await readAllPages((from, to) => query.range(from, to));
    return payments.map(({ tenants, hostel_id, ...payment }) => {
      const tenant = tenants as unknown as { full_name: string; rooms?: { hostel_id: string; room_number: string } | null } | null;
      return {
        ...payment, hostel_id,
        tenant_name: tenant?.full_name ?? "—",
        room_number: tenant?.rooms && tenant.rooms.hostel_id === hostel_id ? tenant.rooms.room_number : "—",
        hostel_name: hostelNameMap.get(hostel_id) ?? "—",
        amount: Number(payment.amount),
        month: String(payment.month),
        method: payment.method ?? "unknown",
      };
    });
  }
  async function loadSnapshot() {
    const payments = admin.from("payments").select("paid_on, amount")
      .in("hostel_id", scopedIds).eq("status", "paid").gte("paid_on", startDate).lte("paid_on", endDate).order("id");
    const expenses = admin.from("expenses").select("expense_date, amount")
      .eq("owner_id", ownerId).in("hostel_id", scopedIds).is("deleted_at", null).eq("status", "paid")
      .gte("expense_date", startDate).lte("expense_date", endDate).order("id");
    const months = new Map<string, { month: string; income: number; expenses: number }>();
    async function sumByMonth<T>(
      pages: AsyncIterable<T[]>, kind: "income" | "expenses",
      date: (row: T) => string, amount: (row: T) => number,
    ) {
      let total = 0;
      for await (const batch of pages) {
        for (const row of batch) {
          const month = date(row).slice(0, 7);
          const entry = months.get(month) ?? { month, income: 0, expenses: 0 };
          const value = Number(amount(row));
          entry[kind] = addMoney(entry[kind], value);
          total = addMoney(total, value);
          months.set(month, entry);
        }
      }
      return total;
    }
    async function sumOutstanding() {
      const dues = await loadDues(scope, await loadResidents(scope, true));
      return summarizeDues(dues).totalOverdue;
    }
    const [totalCollected, totalExpenses, outstandingDues] = await Promise.all([
      sumByMonth(readPages((from, to) => payments.range(from, to)), "income", (row) => row.paid_on, (row) => row.amount),
      sumByMonth(readPages((from, to) => expenses.range(from, to)), "expenses", (row) => row.expense_date, (row) => row.amount),
      sumOutstanding(),
    ]);
    return {
      kpis: { totalCollected, totalExpenses, netOperatingIncome: addMoney(totalCollected, -totalExpenses), outstandingDues },
      chart: Array.from(months.values()).sort((left, right) => left.month.localeCompare(right.month))
        .map((row) => ({ ...row, noi: addMoney(row.income, -row.expenses) })),
    };
  }

  const [snapshot, table] = await Promise.all([
    view === "rows" ? null : loadSnapshot(),
    view === "summary" ? [] : loadRows(),
  ]);
  return { ...snapshot, table };
}
