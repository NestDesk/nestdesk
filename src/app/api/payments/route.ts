import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "../../../lib/supabase/server";
import { createAdminClient } from "../../../lib/supabase/admin";
import { readAllPages, readCountedPage, readPages } from "../../../lib/supabase/read-all-pages";
import { buildPaymentLedger, type LedgerTenant } from "../../../lib/payment-ledger";

type BillingDataRow = {
  hostel_id: string;
  gst_number: string | null;
  pan_number: string | null;
  upi_id: string | null;
  billing_address: string | null;
};

type OwnerContext = {
  ownerId: string;
  hostelIds: string[];
  hostelMap: Map<
    string,
    {
      name: string;
      city: string;
      state: string;
      address: string | null;
      pincode: string | null;
    }
  >;
};

async function getOwnerContext(): Promise<OwnerContext | NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: owner } = await admin
    .from("owners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!owner) {
    return NextResponse.json({ error: "Owner account not found." }, { status: 403 });
  }

  const { data: hostels, error: hostelsError } = await admin
    .from("hostels")
    .select("id, name, city, state, address, pincode")
    .eq("owner_id", owner.id);

  if (hostelsError) {
    return NextResponse.json({ error: hostelsError.message }, { status: 500 });
  }

  const hostelMap = new Map<
    string,
    {
      name: string;
      city: string;
      state: string;
      address: string | null;
      pincode: string | null;
    }
  >();
  for (const row of hostels ?? []) {
    hostelMap.set(row.id, {
      name: row.name,
      city: row.city,
      state: row.state,
      address: row.address ?? null,
      pincode: row.pincode ?? null,
    });
  }

  return {
    ownerId: owner.id,
    hostelIds: Array.from(hostelMap.keys()),
    hostelMap,
  };
}

function generateReceiptNumber(): string {
  const now = new Date();
  const yyyymm = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i += 1) {
    const byte = arr[i];
    suffix += chars[byte % chars.length];
  }
  return `ND-${yyyymm}-${suffix}`;
}

function todayString() {
  return new Date().toISOString().split("T")[0];
}

const paymentRead = z.object({
  hostel_id: z.uuid().optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  status: z.enum(["paid", "disputed"]).optional(),
  attention: z.enum(["review"]).optional(),
  q: z.string().max(200).default(""),
  sort: z.array(z.object({ id: z.string().max(30), desc: z.boolean() })).max(6).default([]),
  offset: z.coerce.number().int().min(0).max(10_000_000).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

type PaymentFilters = z.infer<typeof paymentRead>;
type PaymentAdmin = ReturnType<typeof createAdminClient>;
const paymentFields = "id, tenant_id, hostel_id, amount, month, billing_start, billing_end, status, method, receipt_number, notes, paid_at, paid_on, created_at, updated_at, tenants(full_name, status, move_out_date, rooms(room_number))";

async function loadPaymentTenants(admin: PaymentAdmin, ctx: OwnerContext, hostelIds: string[]): Promise<LedgerTenant[]> {
  if (!hostelIds.length) return [];
  const query = admin.from("tenants")
    .select("id, hostel_id, full_name, status, rent_start_date, join_date, move_out_date, agreed_rent_amount, rooms(hostel_id, room_number, deleted_at)")
    .eq("owner_id", ctx.ownerId).in("hostel_id", hostelIds).is("deleted_at", null).order("id");
  const rows = await readAllPages((from, to) => query.range(from, to));
  return rows.map(({ rooms, ...tenant }) => {
    const room = rooms as unknown as { hostel_id: string; room_number: string; deleted_at: string | null } | null;
    return {
      ...tenant,
      hostel_name: ctx.hostelMap.get(tenant.hostel_id)?.name ?? "Property",
      room_number: room && room.hostel_id === tenant.hostel_id && !room.deleted_at ? room.room_number : null,
    };
  });
}

async function loadPaymentPicker(admin: PaymentAdmin, ctx: OwnerContext) {
  if (!ctx.hostelIds.length) return [];
  const query = admin.from("payments").select("tenant_id, month, billing_end")
    .in("hostel_id", ctx.hostelIds).order("id");
  const tenants = await loadPaymentTenants(admin, ctx, ctx.hostelIds);
  const coverage = new Map(tenants.map((tenant) => [tenant.id, {
    latest_billing_end: null as string | null, latest_payment_month: null as string | null,
  }]));
  for await (const rows of readPages((from, to) => query.range(from, to))) {
    for (const row of rows) {
      const latest = coverage.get(row.tenant_id);
      if (!latest) continue;
      if (!latest.latest_payment_month || row.month > latest.latest_payment_month) latest.latest_payment_month = row.month;
      if (row.billing_end && (!latest.latest_billing_end || row.billing_end > latest.latest_billing_end)) {
        latest.latest_billing_end = row.billing_end;
      }
    }
  }
  return tenants.map((tenant) => ({ ...tenant, ...coverage.get(tenant.id) }));
}

async function loadPaymentSummary(admin: PaymentAdmin, hostelIds: string[], filters: PaymentFilters) {
  if (!hostelIds.length) return [];
  let query = admin.from("payments").select("method, status, amount").in("hostel_id", hostelIds).order("id");
  if (filters.from) query = query.gte("paid_on", filters.from);
  if (filters.to) query = query.lte("paid_on", filters.to);

  const methods = new Map<string | null, {
    method: string | null;
    row_count: number;
    paid_count: number;
    disputed_count: number;
    amount: number;
    paid_amount: number;
    disputed_amount: number;
  }>();
  for await (const rows of readPages((from, to) => query.range(from, to))) {
    for (const row of rows) {
      const total = methods.get(row.method) ?? {
        method: row.method, row_count: 0, paid_count: 0, disputed_count: 0, amount: 0,
        paid_amount: 0, disputed_amount: 0,
      };
      total.row_count += 1;
      const amount = Number(row.amount);
      total.amount += amount;
      if (row.status === "paid") {
        total.paid_count += 1;
        total.paid_amount += amount;
      } else if (row.status === "disputed") {
        total.disputed_count += 1;
        total.disputed_amount += amount;
      }
      methods.set(row.method, total);
    }
  }
  return [...methods.values()];
}

async function loadPaymentLedger(admin: PaymentAdmin, ctx: OwnerContext, hostelIds: string[], filters: PaymentFilters) {
  if (!hostelIds.length) return { ledger: [], total: 0 };
  let query = admin.from("payments").select("tenant_id, paid_on, billing_end, amount")
    .eq("status", "paid").in("hostel_id", hostelIds).order("id");
  if (filters.to) query = query.lte("paid_on", filters.to);
  const tenants = await loadPaymentTenants(admin, ctx, hostelIds);
  const ledger = await buildPaymentLedger(tenants, readPages((from, to) => query.range(from, to)), filters.from, filters.to);
  const search = filters.q.trim().toLowerCase();
  const matching = ledger.filter((row) =>
    (filters.attention !== "review" || row.pending > 0) &&
    (!search || [row.full_name, row.room_number].some((value) => value?.toLowerCase().includes(search))),
  );
  return { ledger: matching.slice(filters.offset, filters.offset + filters.limit), total: matching.length };
}

const databaseSorts = new Set(["month", "amount", "paid_on"]);
const relatedSorts = new Set(["hostel_name", "room_number", "tenant_name"]);

async function loadPaymentPage(admin: PaymentAdmin, ctx: OwnerContext, hostelIds: string[], filters: PaymentFilters) {
  if (!hostelIds.length) return { payments: [], total: 0 };
  const search = filters.q.trim().toLowerCase();
  const sort = filters.sort.filter(({ id }) => databaseSorts.has(id) || relatedSorts.has(id));
  const requiresAppSort = sort.some(({ id }) => relatedSorts.has(id));
  const useDatabasePage = !search && !requiresAppSort;
  let query = admin.from("payments").select(paymentFields, useDatabasePage ? { count: "exact" } : {})
    .in("hostel_id", hostelIds).eq("tenants.owner_id", ctx.ownerId);
  if (filters.from) query = query.gte("paid_on", filters.from);
  if (filters.to) query = query.lte("paid_on", filters.to);
  if (filters.status) query = query.eq("status", filters.status);
  for (const order of sort) {
    if (databaseSorts.has(order.id)) query = query.order(order.id, { ascending: !order.desc, nullsFirst: false });
  }
  query = query.order("paid_on", { ascending: false }).order("created_at", { ascending: false }).order("id", { ascending: false });

  const result = useDatabasePage
    ? await readCountedPage((from, to) => query.range(from, to), filters.offset, filters.limit)
    : { rows: await readAllPages((from, to) => query.range(from, to)), total: 0 };
  let total = result.total;
  const rawRows = result.rows;
  let rows = rawRows.map(({ tenants, ...payment }) => {
    const tenant = tenants as unknown as {
      full_name: string; status: string; move_out_date: string | null;
      rooms: { room_number: string } | null;
    } | null;
    const hostel = ctx.hostelMap.get(payment.hostel_id);
    return {
      ...payment,
      tenant_name: tenant?.full_name ?? "Tenant", room_number: tenant?.rooms?.room_number ?? null,
      tenant_status: tenant?.status ?? null, tenant_move_out_date: tenant?.move_out_date ?? null,
      hostel_name: hostel?.name ?? "Property",
      hostel_location: hostel ? `${hostel.city}, ${hostel.state}` : null,
      hostel_address: hostel?.address ?? null, hostel_pincode: hostel?.pincode ?? null,
      hostel_city: hostel?.city ?? null, hostel_state: hostel?.state ?? null,
    };
  });
  if (!useDatabasePage) {
    if (search) rows = rows.filter((row) => (
      [row.tenant_name, row.room_number, row.receipt_number].some((value) => value?.toLowerCase().includes(search))
    ));
    if (requiresAppSort) {
      const compareText = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
      rows.sort((a, b) => {
        for (const { id, desc } of sort) {
          const key = id as "hostel_name" | "room_number" | "tenant_name" | "month" | "amount" | "paid_on";
          const left = a[key];
          const right = b[key];
          if (left == null && right == null) continue;
          if (left == null) return 1;
          if (right == null) return -1;
          const order = key === "amount" ? Number(left) - Number(right) : compareText.compare(String(left), String(right));
          if (order) return desc ? -order : order;
        }
        return b.paid_on.localeCompare(a.paid_on) || b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id);
      });
    }
    total = rows.length;
    rows = rows.slice(filters.offset, filters.offset + filters.limit);
  }

  if (!rows.length) return { payments: [], total };
  const billingIds = [...new Set(rows.map((row) => row.hostel_id))];
  const { data: billing, error } = await admin.from("property_billing")
    .select("hostel_id, billing_address, gst_number, pan_number, upi_id").in("hostel_id", billingIds);
  if (error) throw new Error(error.message);
  const byHostel = new Map((billing ?? []).map((row) => [row.hostel_id, row]));
  return {
    total,
    payments: rows.map((row) => {
      const detail = byHostel.get(row.hostel_id);
      return {
        ...row,
        hostel_billing_address: detail?.billing_address ?? null, hostel_gst_number: detail?.gst_number ?? null,
        hostel_pan_number: detail?.pan_number ?? null, hostel_upi_id: detail?.upi_id ?? null,
      };
    }),
  };
}

// GET /api/payments — Owner lists all payments across owned properties
export async function GET(request: NextRequest) {
  const ctx = await getOwnerContext();
  if (ctx instanceof NextResponse) return ctx;

  const { searchParams } = request.nextUrl;
  const view = searchParams.get("view");
  if (view === "picker") {
    try {
      return NextResponse.json({ tenants: await loadPaymentPicker(createAdminClient(), ctx) });
    } catch (error) {
      console.error("Could not load payment picker", error);
      return NextResponse.json({ error: "Could not load tenants." }, { status: 500 });
    }
  }
  if (view === "ledger" || view === "summary" || view === "page") {
    let sort: unknown;
    try {
      sort = JSON.parse(searchParams.get("sort") ?? "[]");
    } catch {
      return NextResponse.json({ error: "Invalid payment sort." }, { status: 400 });
    }

    const parsed = paymentRead.safeParse({ ...Object.fromEntries(searchParams), sort });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment filters." }, { status: 400 });
    }

    const filters = parsed.data;
    const hostelIds = filters.hostel_id
      ? ctx.hostelIds.filter((id) => id === filters.hostel_id)
      : ctx.hostelIds;
    const admin = createAdminClient();
    try {
      const data = view === "summary"
        ? { methods: await loadPaymentSummary(admin, hostelIds, filters) }
        : view === "ledger"
          ? await loadPaymentLedger(admin, ctx, hostelIds, filters)
          : await loadPaymentPage(admin, ctx, hostelIds, filters);
      return NextResponse.json({
        ...data,
        hostels: Array.from(ctx.hostelMap, ([id, hostel]) => ({
          id, name: hostel.name, location: `${hostel.city}, ${hostel.state}`,
        })),
      });
    } catch (error) {
      console.error("Could not load payment view", view, error);
      return NextResponse.json({ error: "Could not load payments." }, { status: 500 });
    }
  }

  if (ctx.hostelIds.length === 0) {
    return NextResponse.json({
      payments: [],
      summary: { total: 0, paid: 0, disputed: 0 },
    });
  }

  const hostelFilter = searchParams.get("hostel_id");
  const monthFilter = searchParams.get("month"); // YYYY-MM
  const statusFilter = searchParams.get("status");
  const fromDate = searchParams.get("from"); // YYYY-MM-DD paid_on >=
  const toDate = searchParams.get("to"); // YYYY-MM-DD paid_on <=
  const tenantFilter = searchParams.get("tenant_id");

  const admin = createAdminClient();

  let query = admin
    .from("payments")
    .select(
      "id, tenant_id, hostel_id, amount, month, billing_start, billing_end, status, method, receipt_number, notes, paid_at, paid_on, recorded_by, created_at, updated_at",
    )
    .in("hostel_id", ctx.hostelIds)
    .order("paid_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (hostelFilter && ctx.hostelIds.includes(hostelFilter)) {
    query = query.eq("hostel_id", hostelFilter);
  }
  if (monthFilter) {
    const parsed = new Date(`${monthFilter}-01`);
    if (!isNaN(parsed.getTime())) {
      query = query.eq("month", `${monthFilter}-01`);
    }
  }
  if (statusFilter && ["paid", "disputed"].includes(statusFilter)) {
    query = query.eq("status", statusFilter);
  }
  if (fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
    query = query.gte("paid_on", fromDate);
  }
  if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
    query = query.lte("paid_on", toDate);
  }
  if (tenantFilter) {
    query = query.eq("tenant_id", tenantFilter);
  }

  const { data: payments, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const rows = payments ?? [];

  const billingHostelIds = Array.from(
    new Set(rows.map((p) => p.hostel_id).filter(Boolean)),
  );
  const { data: billingData, error: billingError } = await admin
    .from("property_billing")
    .select("hostel_id, gst_number, pan_number, upi_id, billing_address")
    .in("hostel_id", billingHostelIds);

  if (billingError) {
    return NextResponse.json({ error: billingError.message }, { status: 500 });
  }

  const billingMap = new Map<string, BillingDataRow>(
    (billingData ?? []).map((entry) => [entry.hostel_id, entry as BillingDataRow]),
  );

  const tenantIds = Array.from(
    new Set(rows.map((p) => p.tenant_id).filter((v): v is string => !!v)),
  );

  const { data: tenants } = tenantIds.length
    ? await admin
        .from("tenants")
        .select("id, full_name, room_id, status, move_out_date, rooms(room_number)")
        .in("id", tenantIds)
    : {
        data: [] as Array<{
          id: string;
          full_name: string;
          room_id: string | null;
          status: string | null;
          move_out_date: string | null;
        }>,
      };

  type TenantRow = {
    id: string;
    full_name: string;
    room_id: string | null;
    status: string | null;
    move_out_date: string | null;
    rooms?: { room_number: string } | null;
  };
  const tenantMap = new Map<
    string,
    { fullName: string; roomNumber: string | null; status: string | null; moveOutDate: string | null }
  >();
  for (const t of (tenants ?? []) as TenantRow[]) {
    tenantMap.set(t.id, {
      fullName: t.full_name,
      roomNumber: (t.rooms as { room_number: string } | null)?.room_number ?? null,
      status: t.status ?? null,
      moveOutDate: t.move_out_date ?? null,
    });
  }

  const responseRows = rows.map((p) => {
    const hostel = ctx.hostelMap.get(p.hostel_id);
    const billing = billingMap.get(p.hostel_id);
    const tenant = tenantMap.get(p.tenant_id);
    return {
      ...p,
      hostel_name: hostel?.name ?? "Property",
      hostel_location: hostel ? `${hostel.city}, ${hostel.state}` : null,
      hostel_address: hostel?.address ?? null,
      hostel_city: hostel?.city ?? null,
      hostel_state: hostel?.state ?? null,
      hostel_pincode: hostel?.pincode ?? null,
      hostel_billing_address: billing?.billing_address ?? null,
      hostel_gst_number: billing?.gst_number ?? null,
      hostel_pan_number: billing?.pan_number ?? null,
      hostel_upi_id: billing?.upi_id ?? null,
      tenant_name: tenant?.fullName ?? "Tenant",
      room_number: tenant?.roomNumber ?? null,
      tenant_status: tenant?.status ?? null,
      tenant_move_out_date: tenant?.moveOutDate ?? null,
    };
  });

  const summary = rows.reduce(
    (acc, p) => {
      acc.total += Number(p.amount);
      if (p.status === "paid") acc.paid += Number(p.amount);
      else if (p.status === "disputed") acc.disputed += Number(p.amount);
      return acc;
    },
    { total: 0, paid: 0, disputed: 0 },
  );

  return NextResponse.json({ payments: responseRows, summary });
}

const createSchema = z.object({
  tenant_id: z.string().uuid("Invalid tenant."),
  hostel_id: z.string().uuid("Invalid property."),
  amount: z
    .number({ message: "Amount must be a number." })
    .min(0, "Amount cannot be negative.")
    .max(9999999, "Amount too large."),
  month: z.string().regex(/^\d{4}-\d{2}$/, "Month must be YYYY-MM format."),
  billing_start: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Billing start must be YYYY-MM-DD."),
  billing_end: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Billing end must be YYYY-MM-DD."),
  method: z
    .enum(["cash", "upi", "bank_transfer", "razorpay", "other"])
    .nullable()
    .optional(),
  notes: z.string().max(1000, "Notes too long.").optional().nullable(),
  status: z.enum(["paid", "disputed"]).optional().default("paid"),
  paid_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "paid_on must be YYYY-MM-DD.")
    .optional(),
});

// POST /api/payments — Owner records a new payment
export async function POST(request: NextRequest) {
  const ctx = await getOwnerContext();
  if (ctx instanceof NextResponse) return ctx;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error." },
      { status: 400 },
    );
  }

  const {
    tenant_id,
    hostel_id,
    amount,
    month,
    billing_start,
    billing_end,
    method,
    notes,
    status,
    paid_on,
  } = parsed.data;

  const today = todayString();
  const resolvedPaidOn = paid_on ?? today;

  if (!ctx.hostelIds.includes(hostel_id)) {
    return NextResponse.json(
      { error: "Property not found or access denied." },
      { status: 403 },
    );
  }

  const admin = createAdminClient();

  // Verify tenant belongs to this hostel and owner
  const { data: tenant } = await admin
    .from("tenants")
    .select("id, full_name, room_id, rooms(room_number)")
    .eq("id", tenant_id)
    .eq("hostel_id", hostel_id)
    .eq("owner_id", ctx.ownerId)
    .maybeSingle();

  if (!tenant) {
    return NextResponse.json(
      { error: "Tenant not found or access denied." },
      { status: 403 },
    );
  }

  const isPaid = status === "paid";
  const now = new Date().toISOString();
  const receiptNumber = isPaid ? generateReceiptNumber() : null;

  const { data: payment, error } = await admin
    .from("payments")
    .insert({
      tenant_id,
      hostel_id,
      amount,
      month: `${month}-01`,
      billing_start,
      billing_end,
      status,
      method: method ?? null,
      notes: notes ?? null,
      receipt_number: receiptNumber,
      paid_at: isPaid ? now : null,
      paid_on: resolvedPaidOn,
      recorded_by: ctx.ownerId,
    })
    .select(
      "id, tenant_id, hostel_id, amount, month, billing_start, billing_end, status, method, receipt_number, notes, paid_at, paid_on, created_at, updated_at",
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const hostel = ctx.hostelMap.get(payment.hostel_id);
  const { data: billingRows } = await admin
    .from("property_billing")
    .select("hostel_id, gst_number, pan_number, billing_address")
    .eq("hostel_id", payment.hostel_id);
  const billing = (billingRows ?? [])[0] as
    | {
        hostel_id: string;
        gst_number: string | null;
        pan_number: string | null;
        billing_address: string | null;
      }
    | undefined;
  type TenantRow = { full_name: string; rooms?: { room_number: string } | null };
  const tenantRow = tenant as unknown as TenantRow;

  return NextResponse.json({
    payment: {
      ...payment,
      hostel_name: hostel?.name ?? "Property",
      hostel_location: hostel ? `${hostel.city}, ${hostel.state}` : null,
      hostel_address: hostel?.address ?? null,
      hostel_city: hostel?.city ?? null,
      hostel_state: hostel?.state ?? null,
      hostel_pincode: hostel?.pincode ?? null,
      hostel_billing_address: billing?.billing_address ?? null,
      hostel_gst_number: billing?.gst_number ?? null,
      hostel_pan_number: billing?.pan_number ?? null,
      tenant_name: tenantRow.full_name,
      room_number:
        (tenantRow.rooms as { room_number: string } | null)?.room_number ?? null,
    },
  });
}
