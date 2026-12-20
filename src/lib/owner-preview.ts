import type { OccupancyRoom } from "../components/occupancy/PropertyOccupancyAccordion";
import type { PaymentRow } from "../components/payments/PaymentsHistory";
import type { RoomSummary, TenantRow } from "../components/tenants/tenant-types";
import { summarizeDashboardBilling, summarizeDashboardOccupancy } from "./dashboard-totals";
import { formatDateInIndia, getMonthRange, toIndianDateString } from "./date";
import { accumulateExpenses, emptyExpenseTotals, expenseGroups, type ExpenseRow } from "./expenses";
import { costPerServing } from "./mess-service";
import { buildPaymentLedger } from "./payment-ledger";
import { calculateDirectoryCoverage } from "./tenant-directory";

// The public demo is a self-contained portfolio, never a copy of an owner's records.
const properties = [
  { id: "A", name: "Property A", occupants: [2, 2, 2, 1] },
  { id: "B", name: "Property B", occupants: [2, 2, 1, 0] },
];

export async function createOwnerPreview(today = toIndianDateString()) {
  const month = today.slice(0, 7);
  const { from, to } = getMonthRange(0, month);
  const previous = getMonthRange(-1, month);
  const next = getMonthRange(1, month);
  const day = (n: number) => month + "-" + String(Math.min(n, Number(today.slice(-2)))).padStart(2, "0");
  const shortDate = (date: string) => formatDateInIndia(date, { day: "2-digit", month: "short" });
  const roomsByHostel: Record<string, (RoomSummary & Pick<OccupancyRoom, "status">)[]> = {};
  const tenants: TenantRow[] = [];
  const payments: PaymentRow[] = [];
  const rooms = properties.flatMap(({ id, name, occupants }) => {
    const propertyRooms = occupants.map((occupancy, i) => {
      const number = id + (101 + i);
      const rent = 5000 + i * 500;
      for (let bed = 0; bed < occupancy; bed++) {
        const index = tenants.length + 1;
        const label = String(index).padStart(2, "0");
        const joined = index === 12 ? from : previous.from.slice(0, 8) + String(index * 2).padStart(2, "0");
        const paid = index !== 2 && index !== 10;
        const tenant: TenantRow = {
          id: "tenant-" + label, full_name: "Tenant " + label, status: "active",
          hostel_id: id, hostel_name: name, hostel_location: null,
          room_id: number, room_number: number, phone: null, email: null,
          first_activated_at: joined, profile_completion_percentage: 100,
          agreed_rent_amount: rent, security_deposit: null, security_deposit_returned: null,
          join_date: joined, rent_start_date: joined, move_out_date: null,
          covered_till: paid ? to : previous.to, created_at: joined, updated_at: joined,
        };
        tenants.push(tenant);
        if (paid) {
          const date = day(1 + index % 7);
          payments.push({
            id: "payment-" + label, tenant_id: tenant.id, tenant_name: tenant.full_name,
            hostel_id: id, hostel_name: name, hostel_location: null, room_number: number,
            amount: rent, method: index % 3 ? "upi" : "cash", month, status: "paid",
            receipt_number: "DEMO-" + label, notes: null, billing_start: from, billing_end: to,
            paid_at: date, paid_on: date, created_at: date, updated_at: date,
          });
        }
      }
      const status = occupancy === 2 ? "occupied" : occupancy ? "occupied_partial" : "vacant";
      return { id: number, hostel_id: id, room_number: number, capacity: 2, occupancy, status } as const;
    });
    roomsByHostel[id] = propertyRooms;
    return propertyRooms;
  });
  payments.sort((a, b) => b.paid_on.localeCompare(a.paid_on));
  async function* paymentBatches() { yield payments; }
  const [billing, ledger] = await Promise.all([
    summarizeDashboardBilling(tenants, paymentBatches(), from, to, next.from),
    buildPaymentLedger(tenants, paymentBatches(), from, to),
  ]);
  const coverage = calculateDirectoryCoverage(tenants, today);
  const duesToday = Object.values(coverage).reduce((sum, row) => sum + row.pendingAmount, 0);

  // Supplier bills are part of overall cash flow but have their own directory.
  const days = Number(today.slice(-2));
  const expenses: ExpenseRow[] = ([
    { property: properties[0], title: "Kitchen groceries", category: "mess_groceries", amount: days * 620, date: today },
    { property: properties[1], title: "Kitchen groceries", category: "mess_groceries", amount: days * 406, date: today },
    { property: properties[0], title: "Electricity bill", category: "electricity_bills", amount: 4200, date: day(7) },
    { property: properties[1], title: "Water bill", category: "water", amount: 1800, date: day(5) },
    { property: properties[0], title: "Internet bill", category: "internet", amount: 900, date: day(2) },
  ] as const).map(({ property, title, category, amount, date }, i) => ({
    id: "expense-" + i, hostel_id: property.id, hostel_name: property.name, title, amount,
    category, expense_date: date, status: "paid", payment_mode: "upi",
    is_recurring: false, recurring_frequency: null, next_due_date: null,
    vendor_name: null, bill_number: null, notes: null,
  }));
  const propertyExpenseTotals = accumulateExpenses(emptyExpenseTotals(),
    expenses.filter((row) => expenseGroups.property.all.includes(row.category)));
  const mess = properties.map(({ id, name }) => {
    const residents = tenants.filter((tenant) => tenant.hostel_id === id).length;
    const response = (attending: number, skipping: number) => ({
      attending, skipping, unanswered: residents - attending - skipping,
    });
    const totals = accumulateExpenses(emptyExpenseTotals(),
      expenses.filter((row) => row.hostel_id === id && expenseGroups.mess.all.includes(row.category)));
    const served = days * (id === "A" ? 20 : 14);
    return {
      today, hostelId: id, property: name, residents,
      responses: id === "A"
        ? { Breakfast: response(6, 1), Lunch: response(5, 1), Snacks: response(4, 2), Dinner: response(7, 0) }
        : { Breakfast: response(4, 1), Lunch: response(3, 2), Snacks: response(3, 1), Dinner: response(4, 0) },
      prepared: served + days * 2, served, paid: totals.paid.amount, cost: costPerServing(totals, served),
    };
  });
  return {
    dashboard: {
      ...billing, period: shortDate(from) + " – " + shortDate(to),
      expenses: accumulateExpenses(emptyExpenseTotals(), expenses).paid.amount,
      overview: summarizeDashboardOccupancy(properties, tenants, rooms),
      currentPlan: "micro" as const, status: "Active", expiresOn: next.to,
    },
    roomsByHostel, tenants, ledger, payments, expenses, propertyExpenseTotals, duesToday, mess,
  };
}

export type OwnerPreview = Awaited<ReturnType<typeof createOwnerPreview>>;
