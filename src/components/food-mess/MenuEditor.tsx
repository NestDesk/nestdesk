"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown, Clock3, Copy, MapPin, StickyNote } from "lucide-react";
import {
  hasDishes, meals, menuLimits, weekdays, type MessMenu, type Weekday,
} from "../../lib/food-mess";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { DayPicker, MealLabel } from "./WeeklyMenu";

const examples = {
  Breakfast: { dishes: "Idli, sambar, coconut chutney", time: "7:30 – 9:00 am" },
  Lunch: { dishes: "Rice, dal, roti, mixed vegetables", time: "12:30 – 2:00 pm" },
  Snacks: { dishes: "Tea, samosa", time: "4:30 – 5:30 pm" },
  Dinner: { dishes: "Chapati, paneer curry, curd", time: "7:30 – 9:00 pm" },
};

export function MenuEditor({ menu, onChange, disabled }: {
  menu: MessMenu;
  onChange: (menu: MessMenu) => void;
  disabled: boolean;
}) {
  const [day, setDay] = useState<Weekday>("Monday");
  const planned = weekdays.filter((name) => hasDishes(menu.days[name]));
  const dishes = menu.days[day];

  function updateDay(next: MessMenu["days"][Weekday]) {
    onChange({ ...menu, days: { ...menu.days, [day]: next } });
  }

  return (
    <fieldset disabled={disabled} className="mess-editor grid min-w-0 gap-3">
      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold tracking-tight">
            <CalendarDays className="size-[18px] text-primary" aria-hidden="true" /> Weekly menu
          </h2>
          <span className="text-xs font-medium text-muted-foreground">{planned.length} of 7 days planned</span>
        </div>
        <DayPicker menu={menu} day={day} onChange={setDay} />
        <div className="my-3 flex min-h-9 flex-wrap items-center justify-between gap-1">
          <h3 className="text-[15px] font-semibold">{day}</h3>
          {planned.length > 0 && !planned.includes(day) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="text-primary"><Copy /> Copy from <ChevronDown /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {planned.map((other) => (
                  <DropdownMenuItem key={other} onSelect={() => updateDay({ ...menu.days[other] })}>
                    {other}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <div className="grid gap-4">
          {meals.map((meal) => (
            <Label key={meal} className="mess-dishes grid gap-1.5">
              <MealLabel meal={meal} />
              <Textarea aria-label={day + " " + meal} rows={2} value={dishes[meal]}
                className="min-h-16 resize-y font-normal leading-5"
                placeholder={"e.g. " + examples[meal].dishes} maxLength={menuLimits.items}
                onChange={(event) => updateDay({ ...dishes, [meal]: event.target.value })} />
            </Label>
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          This menu repeats every week. Leave meals blank if they aren’t served.
        </p>
      </Card>

      <Card className="p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-semibold tracking-tight">
          <Clock3 aria-hidden="true" className="size-[18px] text-primary" /> Serving times
        </h2>
        <p className="mb-4 mt-1 text-[13px] text-muted-foreground">Optional. Applies to all days.</p>
        <div className="grid gap-2.5">
          {meals.map((meal) => (
            <Label key={meal} className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-2 text-[13px]">
              {meal}
              <Input aria-label={meal + " serving time"} className="h-10 font-normal"
                value={menu.timings[meal]} placeholder={examples[meal].time} maxLength={menuLimits.timing}
                onChange={(event) => onChange({ ...menu, timings: { ...menu.timings, [meal]: event.target.value } })} />
            </Label>
          ))}
        </div>
        <div className="mt-5 grid gap-4 border-t pt-5">
          <Label className="grid gap-2">
            <span className="flex items-center gap-2"><MapPin className="size-4 text-primary" aria-hidden="true" /> Dining location</span>
            <Input className="h-10 font-normal" value={menu.location} maxLength={menuLimits.location}
              placeholder="e.g. Ground floor, Block A" onChange={(event) => onChange({ ...menu, location: event.target.value })} />
          </Label>
          <Label className="grid gap-2">
            <span className="flex items-center gap-2"><StickyNote className="size-4 text-primary" aria-hidden="true" /> Mess notes</span>
            <Textarea className="resize-y font-normal leading-5" rows={3} value={menu.notes} maxLength={menuLimits.notes}
              placeholder="Special timings, dietary options or contact details"
              onChange={(event) => onChange({ ...menu, notes: event.target.value })} />
          </Label>
        </div>
      </Card>
    </fieldset>
  );
}
