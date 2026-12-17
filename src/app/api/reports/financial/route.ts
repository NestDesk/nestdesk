import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { readAllPages, readPages } from "../../../../lib/supabase/read-all-pages";
import { z } from "zod";

type SupabaseResponse<T> = { data: T | null; error: unknown };
type HostelSummary = { id: string; name: string };
async function getOwnerCtx() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  const admin = createAdminClient();
  const { data: owner } = (await admin
    .from("owners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle()) as SupabaseResponse<{ id: string }>;
  if (!owner) return null;
  const { data: hostels } = (await admin
    .from("hostels")
    .select("id, name")
    .eq("owner_id", owner.id)) as SupabaseResponse<HostelSummary[]>;
  return {
    ownerId: owner.id,
    hostels: hostels ?? [],
    hostelIds: (hostels ?? []).map((h) => h.id),
  };
}

export async function GET(req: NextRequest) {
  const ctx = await getOwnerCtx();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { ownerId } = ctx;

  const url = new URL(req.url);
  const view = url.searchParams.get("view");
  const dates = z.object({ startDate: z.iso.date().optional(), endDate: z.iso.date().optional() })
    .safeParse(Object.fromEntries(url.searchParams));
  if (!dates.success) return NextResponse.json({ error: "Invalid report dates." }, { status: 400 });
  const { startDate, endDate } = dates.data;
  const hostelParam = url.searchParams.get("hostelIds");
  const admin = createAdminClient();

  const hostelNameMap = new Map(ctx.hostels.map((h) => [h.id, h.name]));
  const scopedIds = hostelParam
    ? hostelParam.split(",").filter((id) => ctx.hostelIds.includes(id))
    : ctx.hostelIds;

  if (!scopedIds.length) {
    return NextResponse.json({
      data: {
        kpis: {
          totalCollected: 0,
          totalExpenses: 0,
          netOperatingIncome: 0,
          outstandingDues: 0,
        },
        chart: [],
        table: [],
      },
    });
  }

  async function loadRows() {
    let query = admin.from("payments")
      .select("id, hostel_id, amount, month, status, method, paid_on, receipt_number, tenants(full_name, rooms(room_number))")
      .in("hostel_id", scopedIds).eq("tenants.owner_id", ownerId)
      .order("paid_on", { ascending: false }).order("id");
    if (startDate) query = query.gte("paid_on", startDate);
    if (endDate) query = query.lte("paid_on", endDate);
    const payments = await readAllPages((from, to) => query.range(from, to));
    return payments.map(({ tenants, hostel_id, ...payment }) => {
      const tenant = tenants as unknown as { full_name: string; rooms?: { room_number: string } | null } | null;
      return {
        ...payment,
        tenant_name: tenant?.full_name ?? "—",
        room_number: tenant?.rooms?.room_number ?? "—",
        hostel_name: hostelNameMap.get(hostel_id) ?? "—",
        amount: Number(payment.amount),
        month: String(payment.month),
        method: payment.method ?? "—",
      };
    });
  }
  async function loadSnapshot() {
    let payments = admin.from("payments").select("paid_on, amount")
      .in("hostel_id", scopedIds).eq("status", "paid").order("id");
    let expenses = admin.from("expenses").select("expense_date, amount")
      .eq("owner_id", ownerId).in("hostel_id", scopedIds).is("deleted_at", null).eq("status", "paid").order("id");
    if (startDate) {
      payments = payments.gte("paid_on", startDate);
      expenses = expenses.gte("expense_date", startDate);
    }
    if (endDate) {
      payments = payments.lte("paid_on", endDate);
      expenses = expenses.lte("expense_date", endDate);
    }
    const outstanding = admin.from("payments").select("amount")
      .in("hostel_id", scopedIds).neq("status", "paid").order("id");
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
          entry[kind] += value;
          total += value;
          months.set(month, entry);
        }
      }
      return total;
    }
    async function sumOutstanding() {
      let total = 0;
      for await (const rows of readPages((from, to) => outstanding.range(from, to))) {
        for (const row of rows) total += Number(row.amount);
      }
      return total;
    }
    const [totalCollected, totalExpenses, outstandingDues] = await Promise.all([
      sumByMonth(readPages((from, to) => payments.range(from, to)), "income", (row) => row.paid_on, (row) => row.amount),
      sumByMonth(readPages((from, to) => expenses.range(from, to)), "expenses", (row) => row.expense_date, (row) => row.amount),
      sumOutstanding(),
    ]);
    return {
      kpis: { totalCollected, totalExpenses, netOperatingIncome: totalCollected - totalExpenses, outstandingDues },
      chart: Array.from(months.values()).sort((a, b) => a.month.localeCompare(b.month))
        .map((row) => ({ ...row, noi: row.income - row.expenses })),
    };
  }

  try {
    const [snapshot, table] = await Promise.all([
      view === "rows" ? null : loadSnapshot(),
      view === "summary" ? [] : loadRows(),
    ]);
    return NextResponse.json({ data: { ...snapshot, table } });
  } catch (error) {
    console.error("Could not load financial report", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not load financial report." }, { status: 500 });
  }
}
