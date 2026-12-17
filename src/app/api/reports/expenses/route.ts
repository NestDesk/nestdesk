import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { readAllPages, readPages } from "../../../../lib/supabase/read-all-pages";
import { z } from "zod";

type SupabaseResponse<T> = { data: T | null; error: unknown };
type HostelSummary = { id: string; name: string };

async function getOwnerCtx() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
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
          totalExpenses: 0,
          paidExpenses: 0,
          pendingExpenses: 0,
          disputedExpenses: 0,
        },
        chart: [],
        table: [],
      },
    });
  }

  const { ownerId } = ctx;
  async function loadRows() {
    let query = admin.from("expenses")
      .select("id, hostel_id, title, category, amount, expense_date, status, payment_mode, vendor_name, bill_number, notes")
      .eq("owner_id", ownerId).is("deleted_at", null).in("hostel_id", scopedIds)
      .order("expense_date", { ascending: false }).order("id");
    if (startDate) query = query.gte("expense_date", startDate);
    if (endDate) query = query.lte("expense_date", endDate);
    const expenses = await readAllPages((from, to) => query.range(from, to));
    return expenses.map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category ?? "miscellaneous",
    hostel_name: hostelNameMap.get(row.hostel_id) ?? "—",
    amount: Number(row.amount ?? 0),
    expense_date: row.expense_date ?? "—",
    status: row.status,
    payment_mode: row.payment_mode ?? "—",
    vendor_name: row.vendor_name ?? "—",
    bill_number: row.bill_number ?? "—",
    notes: row.notes ?? "—",
  }));

  }
  async function loadSnapshot() {
    let query = admin.from("expenses").select("expense_date, status, amount")
      .eq("owner_id", ownerId).in("hostel_id", scopedIds).is("deleted_at", null).order("id");
    if (startDate) query = query.gte("expense_date", startDate);
    if (endDate) query = query.lte("expense_date", endDate);

    const monthly = new Map<string, number>();
    const kpis = { totalExpenses: 0, paidExpenses: 0, pendingExpenses: 0, disputedExpenses: 0 };
    for await (const rows of readPages((from, to) => query.range(from, to))) {
      for (const row of rows) {
        const amount = Number(row.amount);
        const month = row.expense_date.slice(0, 7);
        monthly.set(month, (monthly.get(month) ?? 0) + amount);
        kpis.totalExpenses += amount;
        if (row.status === "paid") kpis.paidExpenses += amount;
        if (row.status === "pending") kpis.pendingExpenses += amount;
        if (row.status === "disputed") kpis.disputedExpenses += amount;
      }
    }
    return {
      kpis,
      chart: [...monthly.entries()].sort(([a], [b]) => a.localeCompare(b))
        .map(([month, amount]) => ({ month, amount })),
    };
  }

  try {
    const [snapshot, table] = await Promise.all([
      view === "rows" ? null : loadSnapshot(),
      view === "summary" ? [] : loadRows(),
    ]);
    return NextResponse.json({ data: { ...snapshot, table } });
  } catch (error) {
    console.error("Could not load expenses report", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not load expenses report." }, { status: 500 });
  }
}
