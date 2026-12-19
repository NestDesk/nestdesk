import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "../../../lib/supabase/server";
import { createAdminClient } from "../../../lib/supabase/admin";
import { getTenantProfileCompletion } from "../../../lib/tenant-profile-completion";
import { calculateRent } from "../../../lib/billing";
import { calculateDirectoryCoverage, DEFAULT_TENANT_SORT, filterDirectoryTenants } from "../../../lib/tenant-directory";
import { readAllPages, readCountedPage, readPages } from "../../../lib/supabase/read-all-pages";

const TENANT_DOCS_BUCKET = "tenant-documents";
const photoTenantIds = z.array(z.string().uuid()).min(1).max(50);
const directoryRead = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  page_size: z.coerce.number().int().min(1).max(24).default(24),
  status: z.enum(["all", "pending", "active", "moved_out", "rejected"]).default("active"),
  hostel_id: z.union([z.literal("all"), z.uuid()]).default("all"),
  payment_status: z.enum(["all", "paid", "pending"]).default("all"),
  sort: z.enum(["none", "room_number", "name", "join_date", "profile_completion", "rent_amount"]).default(DEFAULT_TENANT_SORT),
  today: z.iso.date().default(() => new Date().toISOString().slice(0, 10)),
  q: z.string().max(200).default(""),
});
const TENANT_LIST_FIELDS = "id, hostel_id, room_id, full_name, email, phone, occupation_type, institution_name, aadhar_last4, profile_photo_path, govt_id_front_path, govt_id_back_path, alternate_id_path, status, agreed_rent_amount, security_deposit, security_deposit_returned, join_date, rent_start_date, move_out_date, created_at, updated_at, first_activated_at";

async function createSignedUrls(
  paths: Array<string | null>,
  admin: ReturnType<typeof createAdminClient>,
): Promise<Map<string, string>> {
  const uniquePaths = Array.from(
    new Set(paths.filter((path): path is string => Boolean(path))),
  );
  const signedUrls = new Map<string, string>();

  if (uniquePaths.length === 0) {
    return signedUrls;
  }

  const { data, error } = await admin.storage
    .from(TENANT_DOCS_BUCKET)
    .createSignedUrls(uniquePaths, 60 * 30);

  if (error || !data) {
    return signedUrls;
  }

  for (const entry of data) {
    if (entry.path && entry.signedUrl) {
      signedUrls.set(entry.path, entry.signedUrl);
    }
  }

  return signedUrls;
}

async function getLatestPaidByTenant(
  admin: ReturnType<typeof createAdminClient>,
  tenantIds: string[],
) {
  const latestPaidByTenant = new Map<string, string>();
  if (tenantIds.length === 0) return latestPaidByTenant;

  if (tenantIds.length > 400) {
    for (let offset = 0; offset < tenantIds.length; offset += 400) {
      const batch = await getLatestPaidByTenant(admin, tenantIds.slice(offset, offset + 400));
      if (!batch) return null;
      for (const [tenantId, paidEnd] of batch) latestPaidByTenant.set(tenantId, paidEnd);
    }
    return latestPaidByTenant;
  }

  const { data: latestPaidRows, error: latestPaidError } = await admin.rpc(
    "get_latest_paid_billing_end",
    { p_tenant_ids: tenantIds },
  );

  if (!latestPaidError) {
    for (const payment of latestPaidRows ?? []) {
      if (payment.tenant_id && payment.billing_end) {
        latestPaidByTenant.set(payment.tenant_id, payment.billing_end);
      }
    }
    return latestPaidByTenant;
  }

  let payments;
  try {
    payments = await readAllPages((from, to) => admin
      .from("payments")
      .select("tenant_id, billing_end")
      .eq("status", "paid")
      .in("tenant_id", tenantIds)
      .not("billing_end", "is", null)
      .order("id")
      .range(from, to));
  } catch {
    return null;
  }

  for (const payment of payments ?? []) {
    const current = latestPaidByTenant.get(payment.tenant_id);
    if (payment.billing_end && (!current || payment.billing_end > current)) {
      latestPaidByTenant.set(payment.tenant_id, payment.billing_end);
    }
  }
  return latestPaidByTenant;
}

type DirectoryHostel = { id: string; name: string; location: string };
type RoomOption = { id: string; room_number: string; status: string; capacity: number; occupancy: number };

async function loadDirectory(
  admin: ReturnType<typeof createAdminClient>,
  ownerId: string,
  hostels: DirectoryHostel[],
  options: z.infer<typeof directoryRead>,
) {
  const hostelMap = new Map(hostels.map((hostel) => [hostel.id, hostel]));
  const scope = options.hostel_id === "all" ? Array.from(hostelMap.keys())
    : hostelMap.has(options.hostel_id) ? [options.hostel_id] : [];
  if (!scope.length) {
    return { tenants: [], total: 0, hostels, roomsByHostel: {}, paymentCoverageAvailable: true };
  }

  const pageSize = options.page_size;
  const start = (options.page - 1) * pageSize;
  const filterCoverage = options.payment_status !== "all";
  const directSort = options.sort === "join_date" ? "join_date"
    : options.sort === "rent_amount" ? "agreed_rent_amount" : null;
  const useDatabasePage = Boolean(directSort && !filterCoverage && !options.q.trim());
  let tenantsQuery = admin.from("tenants")
    .select(`${TENANT_LIST_FIELDS}, rooms(hostel_id, room_number, deleted_at)`, useDatabasePage ? { count: "exact" } : {})
    .eq("owner_id", ownerId).in("hostel_id", scope).is("deleted_at", null);
  if (options.status !== "all") tenantsQuery = tenantsQuery.eq("status", options.status);
  if (useDatabasePage && directSort) {
    tenantsQuery = tenantsQuery.order(directSort, { ascending: false, nullsFirst: false }).order("full_name");
  }
  tenantsQuery = tenantsQuery.order("id");
  const result = useDatabasePage
    ? await readCountedPage((from, to) => tenantsQuery.range(from, to), start, pageSize)
    : { rows: await readAllPages((from, to) => tenantsQuery.range(from, to)), total: 0 };
  const residents = result.rows;
  const rows = residents.map((tenant) => {
    const hostel = hostelMap.get(tenant.hostel_id);
    const room = tenant.rooms as unknown as { hostel_id: string; room_number: string; deleted_at: string | null } | null;
    return {
      id: tenant.id, hostel_id: tenant.hostel_id, hostel_name: hostel?.name ?? "Property",
      hostel_location: hostel?.location ?? null, room_id: tenant.room_id,
      room_number: room && room.hostel_id === tenant.hostel_id && !room.deleted_at ? room.room_number : null,
      full_name: tenant.full_name, email: tenant.email, phone: tenant.phone, status: tenant.status,
      first_activated_at: tenant.first_activated_at,
      has_profile_photo: Boolean(tenant.profile_photo_path),
      profile_completion_percentage: getTenantProfileCompletion(tenant).percentage,
      agreed_rent_amount: tenant.agreed_rent_amount, security_deposit: tenant.security_deposit,
      security_deposit_returned: tenant.security_deposit_returned, join_date: tenant.join_date,
      rent_start_date: tenant.rent_start_date, move_out_date: tenant.move_out_date,
      created_at: tenant.created_at, updated_at: tenant.updated_at, covered_till: null as string | null,
    };
  });

  let matching = useDatabasePage ? rows : filterDirectoryTenants(rows, options.q, options.sort);
  let paid: Map<string, string> | null = new Map<string, string>();
  if (filterCoverage) {
    paid = await getLatestPaidByTenant(admin, matching.map((tenant) => tenant.id));
    if (paid) {
      for (const tenant of matching) tenant.covered_till = paid.get(tenant.id) ?? null;
      const coverage = calculateDirectoryCoverage(matching, options.today);
      matching = matching.filter((tenant) => coverage[tenant.id]?.status === options.payment_status);
    }
  }
  const tenants = useDatabasePage ? matching : matching.slice(start, start + pageSize);
  const total = useDatabasePage ? result.total : matching.length;
  const visibleHostels = Array.from(new Set(tenants.map((tenant) => tenant.hostel_id)));
  if (!visibleHostels.length) {
    return { tenants, total, hostels, roomsByHostel: {}, paymentCoverageAvailable: paid !== null };
  }

  const [rooms, occupancy, latestPaid] = await Promise.all([
    readAllPages((from, to) => admin.from("rooms").select("id, hostel_id, room_number, status, capacity")
      .in("hostel_id", visibleHostels).is("deleted_at", null).order("room_number").order("id").range(from, to)),
    countActiveRoomOccupants(admin, ownerId, visibleHostels),
    filterCoverage ? paid : getLatestPaidByTenant(admin, tenants.map((tenant) => tenant.id)),
  ]);
  const roomsByHostel: Record<string, RoomOption[]> = {};
  for (const { hostel_id, ...room } of rooms) {
    (roomsByHostel[hostel_id] ??= []).push({ ...room, occupancy: occupancy.get(room.id) ?? 0 });
  }
  for (const tenant of tenants) tenant.covered_till = latestPaid?.get(tenant.id) ?? null;
  return { tenants, total, hostels, roomsByHostel, paymentCoverageAvailable: latestPaid !== null };
}

async function countActiveRoomOccupants(admin: ReturnType<typeof createAdminClient>, ownerId: string, hostelIds: string[]) {
  const count = new Map<string, number>();
  const query = admin.from("tenants").select("room_id").eq("owner_id", ownerId).in("hostel_id", hostelIds)
    .eq("status", "active").is("deleted_at", null).not("room_id", "is", null).order("id");
  for await (const rows of readPages((from, to) => query.range(from, to))) {
    for (const { room_id } of rows) count.set(room_id, (count.get(room_id) ?? 0) + 1);
  }
  return count;
}

async function loadTenantSummary(admin: ReturnType<typeof createAdminClient>, ownerId: string, hostels: DirectoryHostel[]) {
  const empty = { total: 0, pending: 0, active: 0, moved_out: 0, rejected: 0 };
  const summary = { ...empty };
  const propertyStatusCounts = new Map(hostels.map(({ id, name }) => [id, { name, ...empty }]));
  if (hostels.length) {
    const query = admin.from("tenants").select("hostel_id, status").eq("owner_id", ownerId)
      .in("hostel_id", hostels.map(({ id }) => id)).is("deleted_at", null).order("id");
    for await (const rows of readPages((from, to) => query.range(from, to))) {
      for (const { hostel_id, status } of rows) {
        const property = propertyStatusCounts.get(hostel_id);
        if (!property) continue;
        property.total += 1;
        summary.total += 1;
        const key: unknown = status;
        if (key === "pending" || key === "active" || key === "moved_out" || key === "rejected") {
          property[key] += 1;
          summary[key] += 1;
        }
      }
    }
  }
  return { summary, propertyStatusCounts: Object.fromEntries(propertyStatusCounts), hostels };
}

type OwnerContext = {
  ownerId: string;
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
  const { data: owner, error: ownerError } = await admin
    .from("owners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (ownerError) {
    return NextResponse.json({ error: ownerError.message }, { status: 500 });
  }

  if (!owner) {
    return NextResponse.json({ error: "Owner account not found." }, { status: 403 });
  }

  return { ownerId: owner.id };
}

function parseISODate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toISODate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addDays(dateStr: string, days: number) {
  const d = parseISODate(dateStr);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

function calculatePendingCoverage(monthlyRent: number, pendingFrom: string, pendingTo: string) {
  let cursor = parseISODate(pendingFrom);
  const end = parseISODate(pendingTo);
  let totalAmount = 0;

  while (cursor <= end) {
    const periodStart = new Date(cursor);
    const monthEnd = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0);
    const periodEnd = monthEnd < end ? monthEnd : end;
    const calc = calculateRent(monthlyRent, toISODate(periodStart), toISODate(periodEnd));
    totalAmount += calc.payableAmount;
    cursor = new Date(periodEnd);
    cursor.setDate(cursor.getDate() + 1);
  }

  return Math.round(totalAmount * 100) / 100;
}

// GET /api/tenants (owner)
export async function GET(request: NextRequest) {
  const ctx = await getOwnerContext();
  if (ctx instanceof NextResponse) {
    return ctx;
  }

  const admin = createAdminClient();
  const view = request.nextUrl.searchParams.get("view");

  if (view === "photos") {
    const ids = photoTenantIds.safeParse(request.nextUrl.searchParams.get("ids")?.split(","));
    if (!ids.success) {
      return NextResponse.json({ error: "Invalid tenant photo request." }, { status: 400 });
    }

    const { data: rows, error } = await admin
      .from("tenants")
      .select("id, profile_photo_path")
      .eq("owner_id", ctx.ownerId)
      .is("deleted_at", null)
      .in("id", ids.data);

    if (error) return NextResponse.json({ error: "Could not load tenant photos." }, { status: 500 });

    const urls = await createSignedUrls((rows ?? []).map((row) => row.profile_photo_path), admin);
    const photos: Record<string, string> = {};
    for (const row of rows ?? []) {
      const url = row.profile_photo_path && urls.get(row.profile_photo_path);
      if (url) photos[row.id] = url;
    }
    return NextResponse.json({ photos }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const { data: hostels, error: hostelsError } = await admin
    .from("hostels")
    .select("id, name, city, state")
    .eq("owner_id", ctx.ownerId)
    .order("created_at", { ascending: true });

  if (hostelsError) {
    return NextResponse.json({ error: hostelsError.message }, { status: 500 });
  }

  if (view === "summary" || view === "directory") {
    const properties = (hostels ?? []).map((hostel) => ({
      id: hostel.id, name: hostel.name, location: [hostel.city, hostel.state].filter(Boolean).join(", "),
    }));
    if (view === "summary") {
      try {
        return NextResponse.json(await loadTenantSummary(admin, ctx.ownerId, properties));
      } catch {
        return NextResponse.json({ error: "Could not load tenant totals." }, { status: 500 });
      }
    }

    const options = directoryRead.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!options.success) return NextResponse.json({ error: "Invalid tenant filters." }, { status: 400 });
    try {
      return NextResponse.json(await loadDirectory(admin, ctx.ownerId, properties, options.data));
    } catch (error) {
      console.error("Could not load tenant directory", error instanceof Error ? error.message : error);
      return NextResponse.json({ error: "Could not load tenants." }, { status: 500 });
    }
  }

  const hostelIds = (hostels ?? []).map((hostel) => hostel.id);

  if (hostelIds.length === 0) {
    return NextResponse.json({
      tenants: [],
      summary: {
        total: 0,
        pending: 0,
        active: 0,
        moved_out: 0,
        rejected: 0,
      },
      hostels: [],
      roomsByHostel: {},
      paymentCoverageAvailable: true,
    });
  }

  const [
    { data: rooms, error: roomsError },
    { data: tenants, error: tenantsError },
  ] = await Promise.all([
    admin
      .from("rooms")
      .select("id, hostel_id, room_number, status, capacity")
      .in("hostel_id", hostelIds)
      .is("deleted_at", null)
      .order("room_number", { ascending: true }),
    admin
      .from("tenants")
      .select(TENANT_LIST_FIELDS)
      .eq("owner_id", ctx.ownerId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
  ]);

  if (tenantsError) {
    return NextResponse.json({ error: tenantsError.message }, { status: 500 });
  }

  const hostelMap = new Map(
    (hostels ?? []).map((hostel) => [
      hostel.id,
      {
        name: hostel.name,
        location: [hostel.city, hostel.state].filter(Boolean).join(", "),
      },
    ]),
  );

  const roomMap = new Map((rooms ?? []).map((room) => [room.id, room]));

  // Count active tenants per room (only active tenants occupy beds)
  const occupancyPerRoom = new Map<string, number>();
  for (const tenant of tenants ?? []) {
    if (tenant.room_id && tenant.status === "active") {
      occupancyPerRoom.set(
        tenant.room_id,
        (occupancyPerRoom.get(tenant.room_id) ?? 0) + 1,
      );
    }
  }

  const roomsByHostel: Record<
    string,
    Array<{
      id: string;
      room_number: string;
      status: string;
      capacity: number;
      occupancy: number;
    }>
  > = {};

  for (const room of rooms ?? []) {
    if (!roomsByHostel[room.hostel_id]) {
      roomsByHostel[room.hostel_id] = [];
    }
    roomsByHostel[room.hostel_id].push({
      id: room.id,
      room_number: room.room_number,
      status: room.status,
      capacity: room.capacity,
      occupancy: occupancyPerRoom.get(room.id) ?? 0,
    });
  }

  const [latestPaidByTenant, profilePhotoUrls] = await Promise.all([
    getLatestPaidByTenant(admin, (tenants ?? []).map((tenant) => tenant.id)),
    view === "reminder"
      ? new Map<string, string>()
      : createSignedUrls((tenants ?? []).map((tenant) => tenant.profile_photo_path), admin),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const tenantRows = (tenants ?? []).map((tenant) => {
    const hostel = hostelMap.get(tenant.hostel_id);
    const room = tenant.room_id ? roomMap.get(tenant.room_id) : null;
    const completion = getTenantProfileCompletion(tenant);
    const latestPaidEnd = latestPaidByTenant?.get(tenant.id) ?? null;

    const row = {
      id: tenant.id,
      hostel_id: tenant.hostel_id,
      hostel_name: hostel?.name ?? "Property",
      hostel_location: hostel?.location ?? null,
      room_id: tenant.room_id,
      room_number: room?.room_number ?? null,
      full_name: tenant.full_name,
      email: tenant.email,
      phone: tenant.phone,
      status: tenant.status,
      first_activated_at: tenant.first_activated_at,
      profile_completion_percentage: completion.percentage,
      agreed_rent_amount: tenant.agreed_rent_amount,
      security_deposit: tenant.security_deposit,
      security_deposit_returned: tenant.security_deposit_returned,
      join_date: tenant.join_date,
      rent_start_date: tenant.rent_start_date,
      move_out_date: tenant.move_out_date,
      created_at: tenant.created_at,
      updated_at: tenant.updated_at,
      covered_till: latestPaidEnd,
    };

    const effectiveEnd = tenant.status === "moved_out" && tenant.move_out_date
      ? tenant.move_out_date
      : today;
    const pendingFrom = latestPaidEnd ? addDays(latestPaidEnd, 1) : tenant.rent_start_date;
    const pendingTo = pendingFrom && pendingFrom <= effectiveEnd ? effectiveEnd : null;
    const pendingAmount = pendingFrom && pendingTo && tenant.agreed_rent_amount && tenant.agreed_rent_amount > 0
      ? calculatePendingCoverage(Number(tenant.agreed_rent_amount), pendingFrom, pendingTo)
      : 0;

    return {
      ...row,
      profile_photo_url: tenant.profile_photo_path
        ? profilePhotoUrls.get(tenant.profile_photo_path) ?? null
        : null,
      pending_from: pendingFrom,
      pending_to: pendingTo,
      pending_amount: pendingAmount,
    };
  });

  const roomNumberCollator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  });

  tenantRows.sort((a, b) => {
    const aRoom = (a.room_number ?? "").trim();
    const bRoom = (b.room_number ?? "").trim();

    if (!aRoom && !bRoom) return 0;
    if (!aRoom) return 1;
    if (!bRoom) return -1;

    return roomNumberCollator.compare(aRoom, bRoom) || a.full_name.localeCompare(b.full_name);
  });

  const summary = tenantRows.reduce(
    (acc, tenant) => {
      acc.total += 1;
      if (tenant.status === "pending") acc.pending += 1;
      if (tenant.status === "active") acc.active += 1;
      if (tenant.status === "moved_out") acc.moved_out += 1;
      if (tenant.status === "rejected") acc.rejected += 1;
      return acc;
    },
    {
      total: 0,
      pending: 0,
      active: 0,
      moved_out: 0,
      rejected: 0,
    },
  );

  return NextResponse.json({
    tenants: tenantRows,
    summary,
    hostels: (hostels ?? []).map((hostel) => ({
      id: hostel.id,
      name: hostel.name,
      location: [hostel.city, hostel.state].filter(Boolean).join(", "),
    })),
    roomsByHostel,
    paymentCoverageAvailable: latestPaidByTenant !== null,
  });
}
