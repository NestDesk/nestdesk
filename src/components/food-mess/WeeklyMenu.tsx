"use client";

import { useState } from "react";
import { CalendarDays, Coffee, MapPin, Moon, StickyNote, Sun, Sunrise } from "lucide-react";
import { formatDateInIndia } from "../../lib/date";
import {
  hasDishes, meals, todayInIndia, weekdays, type Meal, type MessMenu, type MessMenuRow, type Weekday,
} from "../../lib/food-mess";
import { cn } from "../../lib/utils";
import { Card } from "../ui/card";
import "./food-mess.css";

const mealIcons = {
  Breakfast: { icon: Sunrise, color: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  Lunch: { icon: Sun, color: "bg-orange-500/10 text-orange-700 dark:text-orange-300" },
  Snacks: { icon: Coffee, color: "bg-teal-500/10 text-teal-700 dark:text-teal-300" },
  Dinner: { icon: Moon, color: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" },
};

export function MealLabel({ meal, timing }: { meal: Meal; timing?: string }) {
  const { icon: Icon, color } = mealIcons[meal];
  return (
    <span className="flex items-center gap-2 text-left text-sm font-medium text-foreground">
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", color)}>
        <Icon className="size-[17px]" aria-hidden="true" />
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {meal}
        {timing && <span className="block text-xs font-normal text-muted-foreground">{timing}</span>}
      </span>
    </span>
  );
}

export function DayPicker({ menu, day, onChange }: {
  menu: MessMenu;
  day: Weekday;
  onChange: (day: Weekday) => void;
}) {
  return (
    <div role="group" aria-label="Day of the week" className="mess-days grid grid-cols-7 gap-1 rounded-xl bg-muted p-1">
      {weekdays.map((name) => {
        const filled = hasDishes(menu.days[name]);
        return (
          <button key={name} type="button" aria-pressed={day === name} onClick={() => onChange(name)}
            aria-label={name + (filled ? ", menu added" : ", no items")}
            className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg text-[13px] font-medium text-muted-foreground hover:bg-card aria-pressed:bg-primary aria-pressed:text-primary-foreground">
            {name.slice(0, 3)}
            <span className={cn("size-1 rounded-full", filled && (day === name ? "bg-current" : "bg-primary"))} />
          </button>
        );
      })}
    </div>
  );
}

export function WeeklyMenu({ row, day, onDayChange }: {
  row: MessMenuRow;
  day?: Weekday;
  onDayChange?: (day: Weekday) => void;
}) {
  const { menu } = row;
  const today = todayInIndia();
  const [localDay, setLocalDay] = useState<Weekday>(today);
  const selected = day ?? localDay;

  return (
    <section className="grid grid-cols-1 gap-3">
      <Card className="mess-week overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-2 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold tracking-tight">
            <CalendarDays aria-hidden="true" className="size-[18px] text-primary" /> Weekly menu
          </h2>
          <p className="text-xs text-muted-foreground">
            Updated <time dateTime={row.updated_at}>{formatDateInIndia(row.updated_at)}</time>
          </p>
        </header>
        <DayPicker menu={menu} day={selected} onChange={onDayChange ?? setLocalDay} />
        <table className="w-full table-fixed text-left" aria-label="Weekly meal schedule">
          <thead>
            <tr>
              <th scope="col" className="w-[8rem] pl-5">Day</th>
              {meals.map((meal) => (
                <th key={meal} scope="col" className="px-3">
                  <MealLabel meal={meal} timing={menu.timings[meal]} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weekdays.map((day) => (
              <tr key={day} data-selected={selected === day} aria-current={today === day ? "date" : undefined}>
                <th scope="row" className="pl-5">
                  <span className="text-sm font-semibold tracking-tight text-foreground">{day}</span>
                  {today === day && <span className="block text-xs font-medium text-primary">Today</span>}
                </th>
                {meals.map((meal) => (
                  <td key={meal} className="px-3">
                    <MealLabel meal={meal} timing={menu.timings[meal]} />
                    {menu.days[day][meal]
                      ? <p className="whitespace-pre-line leading-relaxed">{menu.days[day][meal]}</p>
                      : <span className="text-[13px] text-muted-foreground">Not listed</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {(menu.location || menu.notes) && (
        <Card className="grid gap-4 p-4 text-sm sm:p-5">
          {menu.location && (
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <div><h3 className="font-semibold">Dining location</h3><p className="mt-1">{menu.location}</p></div>
            </div>
          )}
          {menu.notes && (
            <div className="flex items-start gap-2">
              <StickyNote className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <div><h3 className="font-semibold">Mess notes</h3><p className="mt-1 whitespace-pre-wrap leading-relaxed">{menu.notes}</p></div>
            </div>
          )}
        </Card>
      )}
    </section>
  );
}
