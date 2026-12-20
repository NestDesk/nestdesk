"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { formatDateInIndia } from "../../lib/date";
import { todayInIndia, type Meal, type MessMenu } from "../../lib/food-mess";
import { listedMeals, type MealChoice } from "../../lib/mess-choices";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { MealLabel } from "./WeeklyMenu";

const endpoint = "/api/tenant/food-mess/choices";

export function TenantMealPlan({ menu, dates, date, onDateChange }: {
  menu: MessMenu;
  dates: string[];
  date: string;
  onDateChange: (date: string) => void;
}) {
  const [choices, setChoices] = useState<MealChoice[]>();
  const [saving, setSaving] = useState<Meal>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const day = todayInIndia(new Date(date));
  const available = listedMeals(menu, date);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const response = await fetch(endpoint, { cache: "no-store", signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!signal.aborted) setChoices(data.choices);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  async function choose(meal: Meal, attending: boolean | null) {
    if (!choices || saving) return;
    setSaving(meal);
    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meal_date: date, meal, attending }),
      });
      if (!response.ok) {
        const { error } = await response.json();
        toast.error(error ?? "Could not save your choice.");
        return;
      }
      const next = choices.filter((row) => row.meal_date !== date || row.meal !== meal);
      if (attending !== null) next.push({ meal_date: date, meal, attending });
      setChoices(next);
      toast.success(attending === null ? "Meal choice cleared." : "Meal choice saved.");
    } catch {
      toast.error("Could not save your choice. Please try again.");
    } finally {
      setSaving(undefined);
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold tracking-tight">
            <CalendarCheck className="size-[18px] text-primary" aria-hidden="true" /> My meal plan
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Your property owner can see your name and choices. Each choice applies only to the selected date.
          </p>
        </div>
        <Select value={date} onValueChange={onDateChange} disabled={!!saving}>
          <SelectTrigger aria-label="Meal date" className="h-10 w-auto gap-3"><SelectValue /></SelectTrigger>
          <SelectContent>
            {dates.map((item, index) => (
              <SelectItem key={item} value={item}>
                {index === 0 ? "Today" : index === 1 ? "Tomorrow" : todayInIndia(new Date(item))}, {formatDateInIndia(item, { day: "numeric", month: "short" })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </header>
      {failed ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <p role="alert" className="text-sm">Could not load your meal choices.</p>
          <Button size="sm" variant="outline" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>
            <RefreshCw /> Try again
          </Button>
        </div>
      ) : !choices ? (
        <p role="status" className="text-sm text-muted-foreground">Loading your choices…</p>
      ) : !available.length ? (
        <p role="status" className="border-t pt-3 text-sm text-muted-foreground">No meals listed for {day}.</p>
      ) : available.map((meal) => {
        const choice = choices.find((row) => row.meal_date === date && row.meal === meal);
        return (
          <div key={meal} className="flex flex-wrap items-center justify-between gap-3 border-t py-3 last:pb-0">
            <div className="flex-[1_1_16rem]">
              <MealLabel meal={meal} timing={menu.timings[meal]} />
              <p className="ml-10 mt-1 whitespace-pre-line text-sm">{menu.days[day][meal]}</p>
            </div>
            <div role="group" aria-label={meal + " choice"} className="flex flex-wrap items-center gap-1.5">
              {saving === meal && <Loader2 aria-label="Saving" className="size-4 animate-spin text-primary" />}
              {[true, false].map((attending) => (
                <Button key={String(attending)} size="sm" disabled={!!saving}
                  aria-pressed={choice?.attending === attending}
                  variant={choice?.attending === attending ? "default" : "outline"}
                  onClick={() => choose(meal, attending)}>
                  {attending ? "Attending" : "Skipping"}
                </Button>
              ))}
              {choice && (
                <Button size="sm" variant="ghost" disabled={!!saving} onClick={() => choose(meal, null)}>Clear</Button>
              )}
            </div>
          </div>
        );
      })}
    </Card>
  );
}
