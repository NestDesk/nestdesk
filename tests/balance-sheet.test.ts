import assert from "node:assert/strict";
import test from "node:test";
import { balanceSheetReport, type BalanceLine } from "../src/lib/reports/balanceSheet";
import { balanceSheetRows } from "../src/lib/reports/balanceSheetRows";
import { csvText } from "../src/lib/reports/exportUtils";
import { addMoney } from "../src/lib/reports/portfolio";

const north = { id: "a", name: "North", is_active: true, city: "Pune", property_code: "N1" };
const south = { ...north, id: "b", name: "South", property_code: "S1" };
const range = { startDate: "2024-02-15", endDate: "2024-02-29" };
const tenant = {
  id: "t", hostel_id: "a", full_name: "Sam", status: "active", join_date: "2024-02-01",
  rent_start_date: "2024-02-01", move_out_date: null, agreed_rent_amount: 2900,
  security_deposit: 500, security_deposit_returned: null,
};
const payment = { hostel_id: "a", tenant_id: "t", paid_on: range.startDate, amount: 2000, method: "upi", receipt_number: "R-01" };
const bill = {
  hostel_id: "a", title: "Repair", category: "repairs", expense_date: range.endDate, status: "paid" as const,
  amount: 200.21, vendor_name: "Vendor", bill_number: "111",
};
function values(line: BalanceLine) {
  return [line.opening, line.change, line.closing];
}
function reconcile(lines: BalanceLine[]) {
  const byName = (label: string) => lines.find((line) => line.label === label)!;
  assert.deepEqual(values(byName("Total assets")), values(byName("Total liabilities and equity")));
  for (const line of lines) {
    assert.equal(addMoney(line.opening, line.change), line.closing);
    if (line.kind === "account") {
      for (const field of ["opening", "change", "closing"] as const) {
        assert.equal(line.details.reduce((sum, part) => addMoney(sum, part[field]), 0), line[field]);
      }
    }
  }
  return (name: string) => values(byName(name));
}

test("opening carries history; both boundaries count and later receipts, bills and other properties do not", () => {
  const report = balanceSheetReport([north], range, "2026-06-15");
  report.recordPayment({ ...payment, paid_on: "2024-02-14", amount: 1000 });
  report.recordPayment(payment);
  report.recordPayment({ ...payment, paid_on: "2024-03-01" });
  report.recordPayment({ ...payment, hostel_id: south.id });
  report.recordExpense(bill);
  report.recordExpense({ ...bill, status: "pending", expense_date: "2023-12-05", amount: 25.1 });
  report.recordExpense({ ...bill, status: "disputed", amount: 10.15 });
  report.recordExpense({ ...bill, expense_date: "2024-03-01" });
  report.recordExpense({ ...bill, hostel_id: south.id });
  const residents = [tenant, { ...tenant, hostel_id: south.id }, { ...tenant, status: "pending" }];
  const statement = report.statement(residents);
  assert.deepEqual(statement, report.statement(residents));
  const row = reconcile(statement.lines);
  assert.deepEqual(statement.lines[0].details.map(({ label }) => label), [
    "Cash brought forward", "2024-02-15 · Rent · Sam · UPI · R-01", "2024-02-29 · Repair · Repairs · Vendor · 111",
  ]);
  assert.deepEqual(row("Net cash from records"), [1500, 1799.79, 3299.79]);
  assert.deepEqual(row("Rent receivable"), [400, -400, 0]);
  assert.deepEqual(row("Rent received in advance"), [0, 100, 100]);
  assert.deepEqual(row("Pending bills"), [25.1, 0, 25.1]);
  assert.deepEqual(row("Disputed bills"), [0, 10.15, 10.15]);
  assert.deepEqual(row("Security deposits held"), [500, 0, 500]);
  assert.deepEqual(row("Accumulated operating surplus"), [1374.9, 1289.64, 2664.54]);
});

test("historical rent stops at move-out, and deposits and refunds are not earnings", () => {
  const report = balanceSheetReport([north], range, range.endDate);
  const moved = { ...tenant, status: "moved_out", security_deposit_returned: 450 };
  const earlier = reconcile(report.statement([{ ...moved, move_out_date: "2024-02-19" }]).lines);
  assert.deepEqual(earlier("Security deposits held"), [500, -450, 50]);
  assert.deepEqual(earlier("Rent receivable"), [1400, 500, 1900]);
  assert.deepEqual(earlier("Accumulated operating surplus"), [1400, 500, 1900]);
  const later = reconcile(report.statement([{ ...moved, move_out_date: "2024-04-15" }]).lines);
  assert.deepEqual(later("Security deposits held"), [500, 0, 500]);
  assert.deepEqual(later("Rent receivable"), [1400, 1500, 2900]);
});

test("a tenant's advance never offsets another's dues; unknown terms use recorded cash only", () => {
  const report = balanceSheetReport([north, south], range, range.endDate);
  report.recordPayment({ ...payment, amount: 3000 });
  report.recordPayment({ ...payment, amount: 0.15, tenant_id: "unknown" });
  const row = reconcile(report.statement([
    tenant, { ...tenant, id: "2", hostel_id: south.id, full_name: "Asha" },
    { ...tenant, id: "unknown", agreed_rent_amount: null, security_deposit: null },
  ]).lines);
  assert.deepEqual(row("Rent receivable"), [2800, 100, 2900]);
  assert.deepEqual(row("Rent received in advance"), [0, 100, 100]);
  assert.deepEqual(row("Accumulated operating surplus"), [2800, 3000.15, 5800.15]);
});

test("prorates partial months across years, with complete intervening months and a single-day period", () => {
  const day = "2024-02-29";
  const report = balanceSheetReport([north], { startDate: day, endDate: day }, day);
  const row = reconcile(report.statement([{ ...tenant, rent_start_date: "2023-12-31" }]).lines);
  assert.deepEqual(row("Rent receivable"), [5793.55, 100, 5893.55]);
});

test("flat downloads carry the entire scoped statement, supporting details and notes, even when collapsed", () => {
  const report = balanceSheetReport([north], range, range.endDate);
  report.recordExpense({ ...bill, status: "pending" });
  const sheet = { ...report.statement([{ ...tenant, full_name: "=1+2" }]), properties: [north, south] };
  const rows = balanceSheetRows(sheet);
  assert.equal(rows.length, sheet.lines.reduce((n, line) => n + line.details.length + 1, sheet.notes.length));
  assert.ok(rows.every((row) => row.From === range.startDate && row.To === range.endDate));
  const csv = csvText(rows);
  assert.match(csv, /North · N1/);
  assert.doesNotMatch(csv, /South/);
  assert.match(csv, /"'=1\+2"/);
  assert.match(csv, /2024-02-29 · Repair · Repairs · Vendor · 111/);
  assert.match(csv, /"Total assets","total",1900,1500,3400/);
});

test("empty portfolios return a zero statement and projections are disclosed", () => {
  const report = balanceSheetReport([], range, "2024-02-20");
  const sheet = report.statement([tenant]);
  assert.match(sheet.notes[0], /projected/);
  assert.ok(sheet.lines.every((line) => !line.details.length && values(line).every((value) => value === 0)));
  reconcile(sheet.lines);
});
