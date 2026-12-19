import { accumulateExpenses, emptyExpenseTotals, type ExpenseStatus } from "../expenses";
import { previousRange, type ReportRange } from "./period";
import { addRoom, ageBands, emptyCapacity, type Capacity, type DueRow, type roomReport } from "./residents";
import type { Property } from "./scope";

export function addMoney(total: number, amount: number) {
  return (Math.round(total * 100) + Math.round(Number(amount) * 100)) / 100;
}

function cash() {
  return { income: 0, paid: 0 };
}

function performance() {
  return {
    ...cash(), ...emptyCapacity(), outstanding: 0, tenantsOwing: 0, open: 0, requests: 0,
    moveIns: 0, moveOuts: 0,
  };
}

export function emptyDay() {
  return { ...cash(), unpaid: 0, moveIns: 0, moveOuts: 0, requests: 0 };
}

export type ActivityDay = ReturnType<typeof emptyDay> & { date: string };

function day(days: Map<string, ActivityDay>, date: string) {
  const point = days.get(date) ?? { date, ...emptyDay() };
  days.set(date, point);
  return point;
}

export type Breakdown = { key: string; value: number; count: number };
export type FloorPerformance = Capacity & { id: string; name: string };
export type PropertyPerformance = Property & ReturnType<typeof performance>;

function addToGroup(groups: Map<string, Breakdown>, key: string, amount: number) {
  const group = groups.get(key) ?? { key, value: 0, count: 0 };
  group.value = addMoney(group.value, amount);
  group.count++;
  groups.set(key, group);
}

function ranked(groups: Map<string, Breakdown>) {
  return [...groups.values()].sort((left, right) => right.value - left.value || left.key.localeCompare(right.key));
}

export function summarizeDues(dues: DueRow[]) {
  let totalOverdue = 0;
  let disputed = 0;
  const groups = new Map(ageBands.map((key) => [key, { key, value: 0, count: 0 }]));
  for (const due of dues) {
    addToGroup(groups, due.bucket, due.amount);
    totalOverdue = addMoney(totalOverdue, due.amount);
    if (due.status === "disputed") disputed = addMoney(disputed, due.amount);
  }
  const buckets = [...groups.values()];
  return { totalOverdue, disputed, totalDefaulters: dues.length, bucket30: buckets[0].value, buckets };
}

export type Ticket = { hostel_id: string; status: string; raised: string; elapsedDays: number };

export function ticketState(status: string) {
  if (status === "open" || status === "in_progress") return "open";
  if (["completed", "resolved", "closed"].includes(status)) return "completed";
  return "rejected";
}

export function summarizeTickets(tickets: Ticket[]) {
  const groups = new Map<string, Breakdown>();
  const counts = { open: 0, completed: 0, rejected: 0 };
  let duration = 0;
  for (const ticket of tickets) {
    const state = ticketState(ticket.status);
    counts[state]++;
    if (state === "completed") duration += ticket.elapsedDays;
    addToGroup(groups, ticket.status, 1);
  }
  return {
    ...counts, total: tickets.length, statuses: ranked(groups),
    avgResolutionDays: counts.completed ? Math.round(duration * 10 / counts.completed) / 10 : 0,
  };
}

type Receipt = { hostel_id: string; paid_on: string; amount: number; method: string | null };
type Expense = { hostel_id: string; expense_date: string; amount: number; status: ExpenseStatus; category: string };

export function portfolioReport(selected: Property[], range: ReportRange) {
  const current = cash();
  const previous = cash();
  const comparison = previousRange(range);
  const cashByProperty = new Map(selected.map(({ id }) => [id, cash()]));
  const days = new Map<string, ActivityDay>();
  const methods = new Map<string, Breakdown>();
  const categories = new Map<string, Breakdown>();
  const expenses = emptyExpenseTotals();

  function recordPayment(receipt: Receipt) {
    const property = cashByProperty.get(receipt.hostel_id);
    const date = receipt.paid_on;
    if (!property || date < comparison.startDate || date > range.endDate) return;
    if (date < range.startDate) {
      previous.income = addMoney(previous.income, receipt.amount);
      return;
    }
    for (const row of [current, property, day(days, date)]) row.income = addMoney(row.income, receipt.amount);
    addToGroup(methods, receipt.method ?? "unknown", receipt.amount);
  }

  function recordExpense(expense: Expense) {
    const property = cashByProperty.get(expense.hostel_id);
    const date = expense.expense_date;
    if (!property || date < comparison.startDate || date > range.endDate) return;
    if (date < range.startDate) {
      if (expense.status === "paid") previous.paid = addMoney(previous.paid, expense.amount);
      return;
    }
    accumulateExpenses(expenses, [expense]);
    const point = day(days, date);
    if (expense.status === "paid") {
      for (const row of [current, property, point]) row.paid = addMoney(row.paid, expense.amount);
    } else {
      point.unpaid = addMoney(point.unpaid, expense.amount);
    }
    addToGroup(categories, expense.category ?? "miscellaneous", expense.amount);
  }

  function summary(rooms: ReturnType<typeof roomReport>, dues: DueRow[], tickets: Ticket[]) {
    const totals = { ...performance(), ...current };
    const properties = new Map(selected.map((property) => [property.id, {
      ...property, ...performance(), ...cashByProperty.get(property.id),
    }]));
    const floors = new Map<string, FloorPerformance>();
    const activity = new Map([...days].map(([date, point]) => [date, { ...point }]));
    const balances = dues.filter((due) => properties.has(due.hostel_id));
    const requests = tickets.filter((ticket) => properties.has(ticket.hostel_id) &&
      ticket.raised >= range.startDate && ticket.raised <= range.endDate);
    for (const room of rooms.table) {
      const property = properties.get(room.hostel_id);
      if (!property) continue;
      addRoom(totals, room);
      addRoom(property, room);
      if (selected.length === 1) {
        const floor = floors.get(room.floor_id) ?? { id: room.floor_id, name: room.floor_name, ...emptyCapacity() };
        addRoom(floor, room);
        floors.set(floor.id, floor);
      }
    }
    for (const movement of rooms.movements) {
      const property = properties.get(movement.hostel_id);
      if (!property || movement.date < range.startDate || movement.date > range.endDate) continue;
      const field = movement.event === "move_in" ? "moveIns" : "moveOuts";
      for (const row of [totals, property, day(activity, movement.date)]) row[field]++;
    }
    for (const due of balances) {
      for (const row of [totals, properties.get(due.hostel_id)!]) {
        row.outstanding = addMoney(row.outstanding, due.amount);
        row.tenantsOwing++;
      }
    }
    for (const ticket of requests) {
      day(activity, ticket.raised).requests++;
      for (const row of [totals, properties.get(ticket.hostel_id)!]) {
        row.requests++;
        if (ticketState(ticket.status) === "open") row.open++;
      }
    }
    return {
      totals, previous, comparison, range, expenses, methods: ranked(methods), categories: ranked(categories),
      dues: summarizeDues(balances), maintenance: summarizeTickets(requests),
      residents: { active: rooms.active, pending: rooms.pending, averageStay: rooms.averageStay },
      performance: [...properties.values()], floors: [...floors.values()],
      activity: [...activity.values()].sort((left, right) => left.date.localeCompare(right.date)),
    };
  }
  return { comparison, recordPayment, recordExpense, summary };
}

export type Overview = ReturnType<ReturnType<typeof portfolioReport>["summary"]> & {
  properties: Property[];
  today: string;
};
