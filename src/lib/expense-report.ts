import type { ExpenseCategory, ExpenseDay } from "./expenses";

function add<K>(map: Map<K, number>, key: K, paise: number) {
  map.set(key, (map.get(key) ?? 0) + paise);
}

function ranked<K>(totals: Map<K, number>) {
  return Array.from(totals, ([id, amount]) => ({ id, total: amount / 100 }))
    .sort((a, b) => b.total - a.total);
}

// API totals are grouped by date, property, status and category, not individual bills.
export function buildExpenseReport(rows: ExpenseDay[], range: { from: string; to: string }) {
  const properties = new Map<string, number>();
  const names = new Map<string, string>();
  const categories = new Map<ExpenseCategory, number>();
  const totals = new Map<string, number>();
  const byProperty = new Map<string, Map<string, number>>();
  const from = range.from || rows[0]?.expense_date;
  const to = range.to || rows[rows.length - 1]?.expense_date;
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  const interval = days > 3650 ? "Yearly" : days > 92 ? "Monthly" : "Daily";
  const bucket = (date: string) => interval === "Yearly" ? date.slice(0, 4) + "-01-01"
    : interval === "Monthly" ? date.slice(0, 7) + "-01" : date;

  for (const row of rows) {
    const amount = Math.round(row.amount * 100);
    const date = bucket(row.expense_date);
    add(properties, row.hostel_id, amount);
    names.set(row.hostel_id, row.hostel_name);
    add(categories, row.category, amount);
    add(totals, date, amount);
    const series = byProperty.get(row.hostel_id) ?? new Map<string, number>();
    add(series, date, amount);
    byProperty.set(row.hostel_id, series);
  }

  const dates: string[] = [];
  if (from && to) {
    const cursor = new Date(bucket(from));
    while (cursor.getTime() <= Date.parse(to)) {
      dates.push(cursor.toISOString().slice(0, 10));
      if (interval === "Yearly") cursor.setUTCFullYear(cursor.getUTCFullYear() + 1);
      else if (interval === "Monthly") cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      else cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }
  const series = (values: Map<string, number>) => dates.map((date) => ({ date, total: (values.get(date) ?? 0) / 100 }));
  const propertyTotals = ranked(properties).map((item) => ({ ...item, label: names.get(item.id)! }));
  return {
    interval,
    categories: ranked(categories),
    properties: propertyTotals,
    trend: series(totals),
    propertyTrends: propertyTotals.map(({ id, label }) => ({
      hostel_id: id, hostel_name: label, totals: series(byProperty.get(id)!),
    })),
  } as const;
}
