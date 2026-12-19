import { chartPeriods, type Interval, type ReportRange } from "./period";
import { addMoney, emptyDay, type ActivityDay } from "./portfolio";

export function activitySeries(activity: ActivityDay[], range: ReportRange, interval: Interval) {
  const ordered = [...activity].sort((left, right) => left.date.localeCompare(right.date));
  let index = 0;
  return chartPeriods(range, interval).map((period) => {
    const totals = emptyDay();
    while (index < ordered.length && ordered[index].date <= period.endDate) {
      const day = ordered[index++];
      if (day.date < period.startDate) continue;
      totals.income = addMoney(totals.income, day.income);
      totals.paid = addMoney(totals.paid, day.paid);
      totals.unpaid = addMoney(totals.unpaid, day.unpaid);
      totals.requests += day.requests;
      totals.moveIns += day.moveIns;
      totals.moveOuts += day.moveOuts;
    }
    return { ...period, ...totals, net: addMoney(totals.income, -totals.paid) };
  });
}

export function chartScale(values: number[], currency: boolean) {
  const units = currency ? 100 : 1;
  const min = Math.round(Math.min(0, ...values) * units);
  const max = Math.round(Math.max(0, ...values) * units);
  const rough = Math.max(1, (max - min) / 4);
  const base = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((size) => size * base >= rough && Number.isInteger(size * base)) ?? 10) * base;
  const bottom = Math.floor(min / step);
  const top = Math.max(bottom + 1, Math.ceil(max / step));
  const ticks = Array.from({ length: top - bottom + 1 }, (_, index) => (top - index) * step / units);
  return { ticks, position: (value: number) => (top - Math.round(value * units) / step) / (top - bottom) * 100 };
}
