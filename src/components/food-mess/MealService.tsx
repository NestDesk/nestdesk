"use client";

import { useState, type FormEvent } from "react";
import { ChevronRight, ClipboardList, RefreshCw, Save } from "lucide-react";
import { toast } from "sonner";
import { formatDateInIndia, toIndianDateString } from "../../lib/date";
import { meals, todayInIndia, type MessMenu } from "../../lib/food-mess";
import { listedMeals, messDates, type MessChoices } from "../../lib/mess-choices";
import { portionsSchema, serviceTotals, type ServiceDay } from "../../lib/mess-service";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Input } from "../ui/input";
import { MealLabel } from "./WeeklyMenu";
import { useMessResource } from "./useMessResource";

export function MealResponses({ propertyId, menu, date, onOpen }: {
  propertyId: string;
  menu?: MessMenu;
  date: string;
  onOpen?: () => void;
}) {
  const available = menu ? listedMeals(menu, date) : [];
  const day = todayInIndia(new Date(date));
  const { data, failed, reload } = useMessResource<MessChoices>(
    available.length ? "/api/food-mess/choices?hostel_id=" + propertyId + "&date=" + date : null,
  );
  return (
    <Card className="p-4 sm:p-5">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold tracking-tight">{onOpen ? "Today’s meals" : "Meal responses"}</h3>
        {onOpen
          ? <button className="overview-link text-[13px] font-medium text-primary" onClick={onOpen}>View meals <ChevronRight /></button>
          : <Button size="sm" variant="ghost" onClick={reload} disabled={!available.length}><RefreshCw />Refresh</Button>}
      </header>
      {!available.length || !menu ? (
        <p className="text-sm text-muted-foreground">{menu ? "No meals listed for " + day + "."
          : "Publish a weekly menu to collect meal choices from tenants."}</p>
      ) : (
        <>
          {failed ? <Button variant="outline" size="sm" onClick={reload}><RefreshCw />Retry meal responses</Button>
            : <p className="text-[13px] text-muted-foreground" role="status">
              {data ? data.responses.length + " of " + data.active + " active tenants responded" : "Loading responses…"}
            </p>}
          <div className="mt-3 divide-y border-t">
            {available.map((meal) => {
              const attending = data?.responses.filter((row) => row.attending.includes(meal)) ?? [];
              const skipping = data?.responses.filter((row) => row.skipping.includes(meal)) ?? [];
              return (
                <div key={meal} className="flex flex-wrap items-center justify-between gap-2 py-3 text-[13px] last:pb-0">
                  <div className="flex-[1_1_13rem]">
                    <MealLabel meal={meal} timing={menu.timings[meal]} />
                    <p className="ml-10 mt-1 line-clamp-2 whitespace-pre-line text-muted-foreground">{menu.days[day][meal]}</p>
                  </div>
                  {data && (
                    <div className="flex flex-wrap gap-x-3 text-muted-foreground">
                      <span className="font-medium text-primary">{attending.length} attending</span>
                      <span>{skipping.length} skipping</span>
                      {!onOpen && <span>{data.active - attending.length - skipping.length} unanswered</span>}
                    </div>
                  )}
                  {!onOpen && (attending.length > 0 || skipping.length > 0) && (
                    <details className="w-full">
                      <summary className="cursor-pointer font-medium text-primary">View names</summary>
                      {attending.length > 0 && <p className="mt-2">Attending: {attending.map((row) => row.name).join(", ")}</p>}
                      {skipping.length > 0 && <p className="mt-2">Skipping: {skipping.map((row) => row.name).join(", ")}</p>}
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </Card>
  );
}

function ServingLog({ propertyId, date, days, onSaved }: {
  propertyId: string;
  date: string;
  days: ServiceDay[];
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const current = days.find((day) => day.service_date === date)?.portions;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const portions = portionsSchema.safeParse(Object.fromEntries(meals.map((meal) => [meal, {
      prepared: Number(form.get(meal + "-prepared")),
      served: Number(form.get(meal + "-served")),
    }])));
    if (!portions.success) {
      toast.error(portions.error.issues[0].message);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/food-mess/service", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hostel_id: propertyId, service_date: date, portions: portions.data }),
      });
      if (!response.ok) {
        toast.error((await response.json()).error ?? "Could not save servings.");
        return;
      }
      toast.success("Serving counts saved for " + formatDateInIndia(date) + ".");
      onSaved();
    } catch {
      toast.error("Could not save servings. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <h3 className="flex items-center gap-2 font-semibold tracking-tight">
        <ClipboardList className="size-[18px] text-primary" /> Serving log
      </h3>
      <p className="mt-1 text-[13px] text-muted-foreground">Actual portions for {formatDateInIndia(date)}. Blank counts as zero.</p>
      <form onSubmit={save}>
        <fieldset className="mt-4 grid min-w-0 grid-cols-[auto_repeat(2,minmax(0,1fr))] items-center gap-2" disabled={saving}>
          {["Meal", "Prepared", "Served"].map((title) => (
            <span className="text-xs font-medium text-muted-foreground" key={title}>{title}</span>
          ))}
          {meals.map((meal) => (
            <div key={meal} className="contents">
              <span className="pr-1 text-sm font-medium">{meal}</span>
              {(["prepared", "served"] as const).map((field) => (
                <Input key={field} className="h-10 px-2" aria-label={meal + " " + field} name={meal + "-" + field}
                  type="number" inputMode="numeric" min="0" max="1000000" placeholder="0" defaultValue={current?.[meal][field]} />
              ))}
            </div>
          ))}
          <Button type="submit" size="sm" className="col-span-full mt-2 justify-self-end"><Save />Save counts</Button>
        </fieldset>
      </form>
    </Card>
  );
}

export function MealService({ propertyId, menu }: { propertyId: string; menu?: MessMenu }) {
  const today = toIndianDateString();
  const [date, setDate] = useState(today);
  const month = date.slice(0, 7);
  const { data, failed, reload } = useMessResource<{ days: ServiceDay[] }>(
    date <= today ? "/api/food-mess/service?hostel_id=" + propertyId + "&date=" + month + "-01" : null,
  );
  const totals = data && serviceTotals(data.days);

  return (
    <section className="grid grid-cols-1 gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Daily meals</h2>
        <div className="flex flex-wrap items-center gap-2">
          {date !== today && <Button variant="ghost" size="sm" onClick={() => setDate(today)}>Today</Button>}
          <Input type="date" aria-label="Service date" className="h-10 w-auto" value={date} max={messDates(today)[6]}
            onChange={(event) => { if (event.target.value && event.target.validity.valid) setDate(event.target.value); }} />
        </div>
      </header>
      <div className="mess-service grid grid-cols-1 items-start gap-4">
        {date >= today && <MealResponses key={`responses-${date}`} propertyId={propertyId} menu={menu} date={date} />}
        {date <= today && (failed
          ? <Button variant="outline" onClick={reload}><RefreshCw /> Retry serving log</Button>
          : data ? <ServingLog key={`servings-${date}`} propertyId={propertyId} date={date} days={data.days} onSaved={reload} />
            : <p role="status" className="text-sm">Loading serving log…</p>)}
      </div>
      {data && totals && (
        <Card className="p-4 sm:p-5">
          <h3 className="font-semibold">{formatDateInIndia(date, { month: "long", year: "numeric" })} · Serving history</h3>
          <p className="my-2 text-[13px] text-muted-foreground">
            {totals.prepared} prepared · {totals.served} served · {totals.surplus} unserved
          </p>
          {!data.days.length && <p className="text-sm">No counts recorded this month.</p>}
          {data.days.map((day) => {
            const counts = serviceTotals([day]);
            return (
              <button key={day.service_date} type="button" onClick={() => setDate(day.service_date)}
                className="flex w-full flex-wrap items-center justify-between gap-2 border-t py-3 text-left text-[13px] hover:text-primary">
                <span className="font-medium">{formatDateInIndia(day.service_date)}</span>
                <span className="flex items-center gap-1">{counts.served} of {counts.prepared} served <ChevronRight className="size-4" /></span>
              </button>
            );
          })}
        </Card>
      )}
    </section>
  );
}
