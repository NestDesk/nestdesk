import { formatDateInIndia, getMonthRange } from "../date";

export type ReportRange = { startDate: string; endDate: string };
export type Interval = "day" | "week" | "month";

const day = 86_400_000;

export function shiftDate(date: string, days: number) {
  return new Date(Date.parse(date) + days * day).toISOString().slice(0, 10);
}

export function daysBetween(startDate: string, endDate: string) {
  return (Date.parse(endDate) - Date.parse(startDate)) / day;
}

function validDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= "1900-01-01" && date < "9999-01-01" &&
    Number.isFinite(Date.parse(date)) && shiftDate(date, 0) === date;
}

export function reportRange(dates: Partial<ReportRange>, today: string): ReportRange {
  const endDate = dates.endDate ?? today;
  const startDate = dates.startDate ?? (validDate(endDate) ? shiftDate(endDate, -29) : "");
  return { startDate, endDate };
}

export function validReportRange({ startDate, endDate }: ReportRange) {
  if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) return false;
  const limit = new Date(startDate);
  limit.setUTCFullYear(limit.getUTCFullYear() + 10);
  return Date.parse(endDate) < limit.getTime();
}

export function reportPresets(today: string) {
  const month = today.slice(0, 7);
  const lastMonth = getMonthRange(-1, month);
  return [
    { label: "Last 30 days", ...reportRange({}, today) },
    { label: "Last 7 days", startDate: shiftDate(today, -6), endDate: today },
    { label: "This month", startDate: `${month}-01`, endDate: today },
    { label: "Last month", startDate: lastMonth.from, endDate: lastMonth.to },
    { label: "Last 90 days", startDate: shiftDate(today, -89), endDate: today },
    { label: "Last 6 months", startDate: getMonthRange(-5, month).from, endDate: today },
    { label: "Year to date", startDate: `${today.slice(0, 4)}-01-01`, endDate: today },
    { label: "Last 12 months", startDate: getMonthRange(-11, month).from, endDate: today },
  ];
}

export function previousRange({ startDate, endDate }: ReportRange): ReportRange {
  const length = daysBetween(startDate, endDate) + 1;
  return { startDate: shiftDate(startDate, -length), endDate: shiftDate(startDate, -1) };
}

export function rangeLabel({ startDate, endDate }: ReportRange) {
  if (startDate === endDate) return formatDateInIndia(startDate);
  const first = startDate.slice(0, 4) === endDate.slice(0, 4)
    ? formatDateInIndia(startDate, { day: "numeric", month: "short" })
    : formatDateInIndia(startDate);
  return `${first} – ${formatDateInIndia(endDate)}`;
}

export function intervalsFor(range: ReportRange): Interval[] {
  const length = daysBetween(range.startDate, range.endDate) + 1;
  const choices: Interval[] = [];
  if (length <= 62) choices.push("day");
  if (length > 7 && length <= 366) choices.push("week");
  if (range.startDate.slice(0, 7) !== range.endDate.slice(0, 7)) choices.push("month");
  return choices;
}

export function chartPeriods({ startDate, endDate }: ReportRange, interval: Interval) {
  const periods: ReportRange[] = [];
  let from = startDate;
  while (from <= endDate) {
    const through = interval === "month" ? getMonthRange(0, from.slice(0, 7)).to
      : interval === "week" ? shiftDate(from, 6) : from;
    periods.push({ startDate: from, endDate: through > endDate ? endDate : through });
    from = shiftDate(through, 1);
  }
  return periods;
}
