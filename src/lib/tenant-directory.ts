import type { PendingBreakdownItem, TenantPaymentCoverage, TenantSortOption } from "../components/tenants/tenant-types";
import { calculateRent } from "./billing";
import { formatDateInIndia } from "./date";

export const DEFAULT_TENANT_SORT = "room_number";

const naturalOrder = new Intl.Collator("en-IN", { numeric: true, sensitivity: "base" });

export function compareRoomNumbers(left: string, right: string) {
  // Numeric collation alone treats distinct labels like "02" and "2" as equal.
  return naturalOrder.compare(left, right) || left.localeCompare(right, "en-IN");
}

export type DirectoryTenant = {
  id: string; hostel_id: string; hostel_name: string; room_number: string | null;
  full_name: string; email: string | null; phone: string | null; status: string;
  rent_start_date: string | null; move_out_date: string | null; covered_till: string | null;
  agreed_rent_amount: number | null; join_date: string | null; profile_completion_percentage: number;
};

function parseISODate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

function addDays(dateStr: string, days: number) {
  const d = parseISODate(dateStr);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

function calculatePendingBreakdown(
  monthlyRent: number,
  pendingFrom: string,
  pendingTo: string,
) {
  let cursor = parseISODate(pendingFrom);
  const end = parseISODate(pendingTo);
  const rows: PendingBreakdownItem[] = [];

  while (cursor <= end) {
    const periodStart = new Date(cursor);
    const monthEnd = new Date(
      periodStart.getFullYear(),
      periodStart.getMonth() + 1,
      0,
    );
    const periodEnd = monthEnd < end ? monthEnd : end;

    const calc = calculateRent(
      monthlyRent,
      toISODate(periodStart),
      toISODate(periodEnd),
    );

    rows.push({
      monthLabel: formatDateInIndia(periodStart, {
        month: "short",
        year: "numeric",
      }),
      start: toISODate(periodStart),
      end: toISODate(periodEnd),
      occupiedDays: calc.occupiedDays,
      daysInMonth: calc.daysInMonth,
      amount: calc.payableAmount,
      isPartial: calc.isProrated,
    });

    cursor = new Date(periodEnd);
    cursor.setDate(cursor.getDate() + 1);
  }

  return rows;
}

type CoverageTenant = Pick<DirectoryTenant,
  "id" | "status" | "rent_start_date" | "agreed_rent_amount" | "covered_till" | "move_out_date"
>;

export function calculateDirectoryCoverage(tenants: CoverageTenant[], today: string) {
  const coverage: Record<string, TenantPaymentCoverage> = {};
  for (const tenant of tenants) {
    const { status, rent_start_date, agreed_rent_amount, covered_till } = tenant;
    if (
      (status !== "active" && status !== "moved_out") ||
      !rent_start_date ||
      !agreed_rent_amount ||
      agreed_rent_amount <= 0
    ) continue;

    const coveredTill = covered_till;
    const effectiveEnd = status === "moved_out" && tenant.move_out_date
      ? tenant.move_out_date
      : today;
    const pendingFrom = coveredTill ? addDays(coveredTill, 1) : rent_start_date;
    const pendingBreakdown = pendingFrom <= effectiveEnd
      ? calculatePendingBreakdown(agreed_rent_amount, pendingFrom, effectiveEnd)
      : [];
    const total = pendingBreakdown.reduce((sum, row) => sum + row.amount, 0);
    const pendingAmount = Math.round(total * 100) / 100;
    const isPending = pendingAmount > 0;

    coverage[tenant.id] = {
      status: isPending ? "pending" : "paid",
      coveredTill,
      pendingFrom: isPending ? pendingFrom : null,
      pendingTo: isPending ? effectiveEnd : null,
      pendingAmount: isPending ? pendingAmount : 0,
      pendingBreakdown: isPending ? pendingBreakdown : [],
    };
  }
  return coverage;
}

export function filterDirectoryTenants<T extends DirectoryTenant>(
  tenants: T[],
  searchQuery: string,
  sortOption: TenantSortOption,
) {
  const query = searchQuery.trim().toLowerCase();
  const phoneDigits = /^[+\d()\s.-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  const roomQuery = query.replace(/^room\s+(?=\S)/, "");
  const matches = tenants.filter((tenant) =>
    !query ||
    tenant.full_name.toLowerCase().includes(query) ||
    (tenant.email ?? "").toLowerCase().includes(query) ||
    (phoneDigits && tenant.phone?.replace(/\D/g, "").includes(phoneDigits)) ||
    (tenant.room_number ?? "").toLowerCase().includes(roomQuery) ||
    tenant.hostel_name.toLowerCase().includes(query),
  );
  if (sortOption === "none") {
    return matches;
  }
  const compareWithMissingLast = <T,>(
    a: T | null | undefined,
    b: T | null | undefined,
    compare: (left: T, right: T) => number,
    descending = false,
  ) => {
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    const result = compare(a, b);
    return descending ? -result : result;
  };
  const sorted = matches.sort((a, b) => {
    if (sortOption === "room_number") {
      // Keep each property's room contiguous before the API slices the page.
      const result = compareWithMissingLast(
        a.room_number?.trim() || null,
        b.room_number?.trim() || null,
        compareRoomNumbers,
      ) || naturalOrder.compare(a.hostel_name, b.hostel_name) || a.hostel_id.localeCompare(b.hostel_id);
      if (result !== 0) return result;
    }
    if (sortOption === "join_date") {
      const aDate = a.join_date ? Date.parse(a.join_date) : null;
      const bDate = b.join_date ? Date.parse(b.join_date) : null;
      const result = compareWithMissingLast(
        Number.isNaN(aDate) ? null : aDate,
        Number.isNaN(bDate) ? null : bDate,
        (left, right) => left - right,
        true,
      );
      if (result !== 0) return result;
    }
    if (sortOption === "profile_completion") {
      const result = compareWithMissingLast(
        a.profile_completion_percentage,
        b.profile_completion_percentage,
        (left, right) => left - right,
        true,
      );
      if (result !== 0) return result;
    }
    if (sortOption === "rent_amount") {
      const result = compareWithMissingLast(
        a.agreed_rent_amount,
        b.agreed_rent_amount,
        (left, right) => left - right,
        true,
      );
      if (result !== 0) return result;
    }
    return naturalOrder.compare(a.full_name, b.full_name) || a.id.localeCompare(b.id);
  });
  return sorted;
}

/** Combine the loaded pages without reordering the server's search results. */
export function groupTenantsByRoom<T extends Pick<DirectoryTenant, "hostel_id" | "room_number">>(tenants: T[]) {
  const groups = new Map<string, T[]>();
  for (const tenant of tenants) {
    const key = tenant.hostel_id + ":" + (tenant.room_number?.trim() || "");
    const group = groups.get(key);
    if (group) group.push(tenant);
    else groups.set(key, [tenant]);
  }
  return Array.from(groups, ([key, members]) => ({ key, members }));
}
