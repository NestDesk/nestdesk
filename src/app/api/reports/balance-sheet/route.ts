import type { NextRequest } from "next/server";
import { balanceSheetReport } from "../../../../lib/reports/balanceSheet";
import { reportRequest } from "../../../../lib/reports/scope";
import { readAllPages, readPages } from "../../../../lib/supabase/read-all-pages";

export function GET(req: NextRequest) {
  return reportRequest(req, async ({ admin, ownerId, scopedIds, selected, properties, startDate, endDate, today }) => {
    const report = balanceSheetReport(selected, { startDate, endDate }, today);
    if (!scopedIds.length) return { properties, ...report.statement([]) };

    // Both opening and closing positions need history before the selected period.
    const payments = admin.from("payments").select("hostel_id, tenant_id, paid_on, amount, method, receipt_number")
      .in("hostel_id", scopedIds).eq("status", "paid").lte("paid_on", endDate).order("id");
    const expenses = admin.from("expenses")
      .select("hostel_id, title, amount, category, expense_date, status, vendor_name, bill_number")
      .eq("owner_id", ownerId).in("hostel_id", scopedIds).is("deleted_at", null)
      .lte("expense_date", endDate).order("expense_date").order("id");
    const tenants = admin.from("tenants")
      .select("id, hostel_id, full_name, status, rent_start_date, join_date, move_out_date, agreed_rent_amount, security_deposit, security_deposit_returned")
      .eq("owner_id", ownerId).in("hostel_id", scopedIds).is("deleted_at", null)
      .in("status", ["active", "moved_out"]).order("full_name").order("id");

    async function collectPayments() {
      for await (const rows of readPages((from, to) => payments.range(from, to))) rows.forEach(report.recordPayment);
    }
    async function collectExpenses() {
      for await (const rows of readPages((from, to) => expenses.range(from, to))) rows.forEach(report.recordExpense);
    }
    const [residents] = await Promise.all([
      readAllPages((from, to) => tenants.range(from, to)), collectPayments(), collectExpenses(),
    ]);
    return { properties, ...report.statement(residents) };
  }, { includesExpenseDetails: true });
}
