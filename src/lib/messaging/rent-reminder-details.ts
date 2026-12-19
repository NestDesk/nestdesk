import { formatDateInIndia, toIndianDateString } from "../date";

export const MAX_REMINDERS_PER_MONTH = 3;
export const REMINDER_COOLDOWN_HOURS = 24;
export const RENT_REMINDER_FOOTER = "NestDesk.in Property management Solutions";

type RentTerms = {
  rentStart: string;
  agreedRent: number;
  coveredThrough: string | null;
};

function shiftDays(iso: string, days: number) {
  const date = new Date(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Always use the original anchor, so a short February doesn't permanently move the cycle.
function anchorInMonth(iso: string, day: number, offset = 0) {
  const [year, month] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + offset, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + offset, Math.min(day, last))).toISOString().slice(0, 10);
}

export function getReminderCycle({ rentStart, agreedRent, coveredThrough }: RentTerms, today: string) {
  const anchor = Number(rentStart.slice(-2));
  // Never roll arrears into the reminder or ask for a full month overlapping paid coverage.
  let start = anchorInMonth(today, anchor);
  if (start > today) start = anchorInMonth(today, anchor, -1);
  if (start < rentStart) start = rentStart;
  if (coveredThrough && coveredThrough >= start) {
    start = anchorInMonth(coveredThrough, anchor);
    if (start <= coveredThrough) start = anchorInMonth(coveredThrough, anchor, 1);
  }
  return {
    start,
    end: shiftDays(anchorInMonth(start, anchor, 1), -1),
    due: shiftDays(start, 7),
    amount: agreedRent,
  };
}

export type RentReminder = ReturnType<typeof getReminderCycle> & {
  tenantId: string;
  name: string;
  phone: string;
  hostelId: string;
  property: string;
  room: string | null;
  upi: string | null;
  count: number;
  lastSent: string | null;
};

export function reminderUsage(sentAt: string[], today: string) {
  const month = today.slice(0, 7);
  let count = 0;
  let lastSent: string | null = null;
  for (const timestamp of sentAt) {
    // Historical attempt_count values were cumulative. Each successful row is one send.
    if (toIndianDateString(new Date(timestamp)).startsWith(month)) count++;
    if (!lastSent || Date.parse(timestamp) > Date.parse(lastSent)) lastSent = timestamp;
  }
  return { count, lastSent };
}

export function reminderBlock(row: RentReminder, now: number) {
  if (!row.phone) return "Invalid or missing phone";
  if (row.count >= MAX_REMINDERS_PER_MONTH) return "Monthly limit reached";
  if (row.lastSent) {
    const remaining = Date.parse(row.lastSent) + REMINDER_COOLDOWN_HOURS * 3_600_000 - now;
    if (remaining > 0) {
      const minutes = Math.ceil(remaining / 60_000);
      return `Wait ${minutes >= 60 ? Math.floor(minutes / 60) + "h " : ""}${minutes % 60}m`;
    }
  }
  return null;
}

// The preview and the MSG91 body parameters use the same exact strings, in template order.
export function reminderValues(row: RentReminder) {
  return {
    tenant_name: row.name,
    start_date: formatDateInIndia(row.start),
    end_date: formatDateInIndia(row.end),
    rent_amount: String(row.amount),
    due_date: formatDateInIndia(row.due),
    upi_id: row.upi || "Please contact the property for payment details.",
    property_name: row.property,
  };
}

export function reminderMessage(row: RentReminder) {
  const v = reminderValues(row);
  return `Hi ${v.tenant_name}

Your rent for the billing period ${v.start_date} - ${v.end_date} is due.
Please make the payment of Rs${v.rent_amount} by ${v.due_date} to avoid late payment charges.

${v.upi_id}
${v.property_name}

Thank you!`;
}
