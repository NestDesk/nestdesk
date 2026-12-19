import { calculateRent, getFinalBillingPeriod, getFirstBillingPeriod } from "../billing";
import { getExpenseCategoryLabel, type ExpenseStatus } from "../expenses";
import { shiftDate, type ReportRange } from "./period";
import { addMoney } from "./portfolio";
import type { Property } from "./scope";

type Balance = { opening: number; closing: number; change: number };
type Detail = Balance & { property: string; label: string };
export type BalanceLine = Balance & {
  section: "Assets" | "Liabilities" | "Equity";
  label: string;
  kind: "account" | "total" | "grand";
  details: Detail[];
};
export type BalanceSheet = {
  range: ReportRange;
  properties: Property[];
  selected: Property[];
  lines: BalanceLine[];
  notes: string[];
};

type Tenant = {
  id: string; hostel_id: string; full_name: string; status: string;
  rent_start_date: string | null; join_date: string | null; move_out_date: string | null;
  agreed_rent_amount: number | null; security_deposit: number | null; security_deposit_returned: number | null;
};
type Receipt = {
  hostel_id: string; tenant_id: string; paid_on: string; amount: number; method: string | null; receipt_number: string | null;
};
type Bill = {
  hostel_id: string; title: string; expense_date: string; amount: number; status: ExpenseStatus;
  category: string; vendor_name: string | null; bill_number: string | null;
};

export function propertyLabel(property: Property) {
  return [property.name, property.property_code || property.city].filter(Boolean).join(" · ");
}

function balance(opening = 0, closing = 0): Balance {
  return { opening, closing, change: addMoney(closing, -opening) };
}

function accumulate(target: Balance, amount: Balance) {
  target.opening = addMoney(target.opening, amount.opening);
  target.closing = addMoney(target.closing, amount.closing);
  target.change = addMoney(target.closing, -target.opening);
  return target;
}

// Only the boundary months need proration, even for long tenancies.
function accruedRent(start: string, end: string, rate: number) {
  if (end < start) return 0;
  const [year, month] = start.split("-").map(Number);
  const [lastYear, lastMonth] = end.split("-").map(Number);
  const months = (lastYear - year) * 12 + lastMonth - month;
  if (!months) return calculateRent(rate, start, end).payableAmount;
  const first = getFirstBillingPeriod(start, rate).payableAmount;
  const last = getFinalBillingPeriod(end, rate).payableAmount;
  return addMoney(addMoney(first, last), (months - 1) * rate);
}

function account(section: BalanceLine["section"], label: string, details: Detail[]): BalanceLine {
  return { section, label, kind: "account", details, ...details.reduce(accumulate, balance()) };
}

function total(section: BalanceLine["section"], label: string, parts: BalanceLine[], grand = false): BalanceLine {
  return { section, label, kind: grand ? "grand" : "total", details: [], ...parts.reduce(accumulate, balance()) };
}

export function balanceSheetReport(selected: Property[], range: ReportRange, today: string) {
  const { startDate, endDate } = range;
  const openingDate = shiftDate(startDate, -1);
  const books = new Map(selected.map((property) => [property.id, {
    name: propertyLabel(property), receipts: new Map<string, Balance>(),
    collected: balance(), costs: balance(), openingCash: 0,
  }]));
  const payments: Receipt[] = [];
  const paidBills: Detail[] = [];
  const pending: Detail[] = [];
  const disputed: Detail[] = [];

  function dated(date: string, amount: number) {
    return balance(date < startDate ? amount : 0, date <= endDate ? amount : 0);
  }
  function recordPayment(row: Receipt) {
    const book = books.get(row.hostel_id);
    if (!book || row.paid_on > endDate) return;
    const amount = dated(row.paid_on, Number(row.amount));
    if (row.paid_on < startDate) book.openingCash = addMoney(book.openingCash, amount.opening);
    else payments.push(row);
    book.receipts.set(row.tenant_id, accumulate(book.receipts.get(row.tenant_id) ?? balance(), amount));
    accumulate(book.collected, amount);
  }

  function recordExpense(row: Bill) {
    const book = books.get(row.hostel_id);
    if (!book || row.expense_date > endDate) return;
    const cost = dated(row.expense_date, -Number(row.amount));
    accumulate(book.costs, cost);
    if (row.status === "paid" && row.expense_date < startDate) {
      book.openingCash = addMoney(book.openingCash, cost.opening);
      return;
    }
    const label = [row.expense_date, row.title, getExpenseCategoryLabel(row.category), row.vendor_name, row.bill_number]
      .filter(Boolean).join(" · ");
    const bills = row.status === "paid" ? paidBills : row.status === "pending" ? pending : disputed;
    const amount = row.status === "paid" ? cost : dated(row.expense_date, Number(row.amount));
    bills.push({ property: book.name, label, ...amount });
  }

  function statement(tenants: Tenant[]): Pick<BalanceSheet, "range" | "selected" | "lines" | "notes"> {
    const cash: Detail[] = [...paidBills];
    const receivables: Detail[] = [];
    const advances: Detail[] = [];
    const deposits: Detail[] = [];
    const earnings: Detail[] = [];
    const positions = new Map([...books].map(([id, book]) => [id, {
      earned: { ...book.collected }, openingCash: book.openingCash,
    }]));
    const add = (list: Detail[], property: string, label: string, amount: Balance) => {
      if (amount.opening || amount.closing) list.push({ property, label, ...amount });
    };
    const byTenant = new Map(tenants.map((tenant) => [tenant.id, tenant]));
    for (const row of payments) {
      const tenant = byTenant.get(row.tenant_id);
      const method = row.method === "upi" ? "UPI" : getExpenseCategoryLabel(row.method ?? "unspecified");
      const label = [row.paid_on, "Rent", tenant?.hostel_id === row.hostel_id && tenant.full_name, method, row.receipt_number]
        .filter(Boolean).join(" · ");
      add(cash, books.get(row.hostel_id)!.name, label, balance(0, Number(row.amount)));
    }
    for (const tenant of tenants) {
      const book = books.get(tenant.hostel_id);
      if (!book || !["active", "moved_out"].includes(tenant.status)) continue;
      const position = positions.get(tenant.hostel_id)!;
      const joined = tenant.join_date ?? tenant.rent_start_date;
      const left = tenant.move_out_date;
      const name = tenant.full_name;
      if (joined && joined <= endDate && tenant.security_deposit) {
        const deposit = Number(tenant.security_deposit);
        const returned = Math.min(deposit, Number(tenant.security_deposit_returned ?? 0));
        const received = dated(joined, deposit);
        const refund = left && left <= endDate ? dated(left, -returned) : balance();
        const held = accumulate({ ...received }, refund);
        position.openingCash = addMoney(position.openingCash, held.opening);
        add(cash, book.name, `${joined} · Deposit received · ${name}`, balance(0, received.change));
        add(cash, book.name, `${left} · Deposit returned · ${name}`, balance(0, refund.change));
        add(deposits, book.name, name, held);
      }
      const start = tenant.rent_start_date ?? joined;
      const rate = Number(tenant.agreed_rent_amount);
      if (!start || rate <= 0 || (tenant.status === "moved_out" && !left)) continue;
      const receipts = book.receipts.get(tenant.id) ?? balance();
      const due = (asOf: string, paid: number) =>
        addMoney(accruedRent(start, left && left < asOf ? left : asOf, rate), -paid);
      const opening = due(openingDate, receipts.opening);
      const closing = due(endDate, receipts.closing);
      // Never offset one tenant's credit against another tenant's receivable.
      add(receivables, book.name, name, balance(Math.max(0, opening), Math.max(0, closing)));
      add(advances, book.name, name, balance(Math.max(0, -opening), Math.max(0, -closing)));
      accumulate(position.earned, balance(opening, closing));
    }
    const carried: Detail[] = [];
    for (const [id, book] of books) {
      const { openingCash, earned } = positions.get(id)!;
      add(carried, book.name, "Cash brought forward", balance(openingCash, openingCash));
      add(earnings, book.name, "Rent earned", earned);
      add(earnings, book.name, "Less all recorded expenses", book.costs);
    }
    const assets = [
      account("Assets", "Net cash from records", [...carried, ...cash.sort((a, b) => a.label.localeCompare(b.label))]),
      account("Assets", "Rent receivable", receivables),
    ];
    const liabilities = [
      account("Liabilities", "Security deposits held", deposits),
      account("Liabilities", "Rent received in advance", advances),
      account("Liabilities", "Pending bills", pending),
      account("Liabilities", "Disputed bills", disputed),
    ];
    const equity = account("Equity", "Accumulated operating surplus", earnings);
    const totalAssets = total("Assets", "Total assets", assets);
    const totalLiabilities = total("Liabilities", "Total liabilities", liabilities);
    const lines = [
      ...assets, totalAssets, ...liabilities, totalLiabilities, equity,
      total("Equity", "Total liabilities and equity", [totalLiabilities, equity], true),
    ];
    const notes = [
      "Operating estimate in INR. Opening balances include records before the start date. Closing balances include the end date.",
      "Net cash starts at zero and is not a bank balance. External funds, owner withdrawals, loans and fixed assets are not tracked.",
      "Rent is prorated at the current agreed rate from rent start (or join date) through move-out or the cutoff. Paid receipts reduce each tenant’s balance; excess payments are advances. Without complete terms, only paid rent is counted.",
      "Receivables include former tenants. They may differ from Rent dues, which uses paid billing periods for active tenants only.",
      "Deposits are assumed received on joining and refunded on move-out up to the deposit amount. Unreturned amounts remain liabilities.",
      "Current statuses apply to historical records. Paid bills reduce cash on the expense date. Pending and disputed bills count as liabilities. All three reduce operating surplus.",
    ];
    if (endDate > today) notes.unshift("Future rent is projected using current terms. Future collections and bills are included only if already recorded.");
    return { range, selected, lines, notes };
  }
  return { recordPayment, recordExpense, statement };
}
