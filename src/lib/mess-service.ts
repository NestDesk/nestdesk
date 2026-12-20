import { z } from "zod";
import { meals } from "./food-mess";
import type { ExpenseTotals } from "./expenses";

const quantity = z.number().int().min(0).max(1_000_000);
export const portionsSchema = z.record(z.enum(meals), z.object({
  prepared: quantity,
  served: quantity,
})).superRefine((counts, ctx) => {
  for (const meal of meals) {
    if (counts[meal].served > counts[meal].prepared) {
      ctx.addIssue({ code: "custom", message: meal + ": served portions cannot exceed prepared portions." });
    }
  }
});

export type Portions = z.infer<typeof portionsSchema>;
export type ServiceDay = { service_date: string; portions: Portions };

export function serviceTotals(days: ServiceDay[]) {
  let prepared = 0;
  let served = 0;
  for (const { portions } of days) {
    for (const meal of meals) {
      prepared += portions[meal].prepared;
      served += portions[meal].served;
    }
  }
  return { prepared, served, surplus: prepared - served };
}

// Resident responses are forecasts, not the number of plates actually served.
export function costPerServing(totals: ExpenseTotals, served: number) {
  if (!served || !(totals.paid.count + totals.pending.count)) return null;
  const paise = Math.round(totals.paid.amount * 100) + Math.round(totals.pending.amount * 100);
  return Math.round(paise / served) / 100;
}
