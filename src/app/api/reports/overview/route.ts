import type { NextRequest } from "next/server";
import { loadDues, loadResidents, loadTickets } from "../../../../lib/reports/loaders";
import { portfolioReport } from "../../../../lib/reports/portfolio";
import { roomReport } from "../../../../lib/reports/residents";
import { reportRequest } from "../../../../lib/reports/scope";
import { readPages } from "../../../../lib/supabase/read-all-pages";

export function GET(req: NextRequest) {
  return reportRequest(req, async (scope) => {
    const { admin, selected, scopedIds, hostelNameMap, today, properties, startDate, endDate } = scope;
    const range = { startDate, endDate };
    const report = portfolioReport(selected, range);

    async function payments() {
      if (!scopedIds.length) return;
      const query = admin.from("payments").select("hostel_id, paid_on, amount, method")
        .in("hostel_id", scopedIds).eq("status", "paid")
        .gte("paid_on", report.comparison.startDate).lte("paid_on", endDate).order("id");
      for await (const page of readPages((from, to) => query.range(from, to))) page.forEach(report.recordPayment);
    }

    async function expenses() {
      if (!scopedIds.length) return;
      const query = admin.from("expenses").select("hostel_id, expense_date, amount, status, category")
        .eq("owner_id", scope.ownerId).in("hostel_id", scopedIds).is("deleted_at", null)
        .gte("expense_date", report.comparison.startDate).lte("expense_date", endDate).order("id");
      for await (const page of readPages((from, to) => query.range(from, to))) page.forEach(report.recordExpense);
    }

    const housing = loadResidents(scope);
    const [occupancy, dues, tickets] = await Promise.all([
      housing.then(({ residents, rooms }) => roomReport(rooms, residents, hostelNameMap, range, today)),
      housing.then((data) => loadDues(scope, data)),
      loadTickets(scope), payments(), expenses(),
    ]);
    return { properties, today, ...report.summary(occupancy, dues, tickets) };
  });
}
