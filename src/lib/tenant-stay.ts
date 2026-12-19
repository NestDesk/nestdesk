import { getMonthRange, toIndianDateString } from "./date";
import { calculateDirectoryCoverage, type DirectoryTenant } from "./tenant-directory";

export const TENANT_REQUEST_LIMIT = 3;

// Both the dashboard and the request limit reset at midnight in India.
export function maintenanceMonth(today = toIndianDateString()) {
  const month = today.slice(0, 7);
  return {
    monthStart: `${getMonthRange(0, month).from}T00:00:00+05:30`,
    monthEnd: `${getMonthRange(1, month).from}T00:00:00+05:30`,
  };
}

export type Stay = Pick<DirectoryTenant,
  "id" | "status" | "join_date" | "rent_start_date" | "move_out_date" | "agreed_rent_amount"
>;

// Use the same prorated coverage as the owner's tenant directory, not the
// monthly collections ledger. The month-end figure includes today's balance.
export function stayBalances(stay: Stay, paidThrough: string | null, today: string) {
  const movedOut = stay.status === "moved_out";
  if (movedOut && !stay.move_out_date) return null;

  const record = {
    ...stay,
    rent_start_date: stay.rent_start_date ?? stay.join_date,
    covered_till: paidThrough,
  };
  const balance = calculateDirectoryCoverage([record], today)[stay.id];
  if (!balance) return null;

  const monthEnd = getMonthRange(0, today.slice(0, 7)).to;
  const period = movedOut || today === monthEnd
    ? balance
    : calculateDirectoryCoverage([record], monthEnd)[stay.id];
  return { balance, period };
}
