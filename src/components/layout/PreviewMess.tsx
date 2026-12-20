"use client";

import { useState } from "react";
import { Building2, CalendarDays, ChevronDown, IndianRupee, LayoutDashboard, Package, Utensils } from "lucide-react";
import { formatDateInIndia } from "../../lib/date";
import { meals, type MessMenu } from "../../lib/food-mess";
import { isLowStock } from "../../lib/mess-stock";
import type { OwnerPreview } from "../../lib/owner-preview";
import { MealLabel, WeeklyMenu } from "../food-mess/WeeklyMenu";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { rupees } from "./OverviewMetrics";

const sharedMenu: MessMenu = {
  days: {
    Monday: { Breakfast: "Idli, sambar", Lunch: "Rajma, rice, salad", Snacks: "Tea, samosa", Dinner: "Roti, paneer masala" },
    Tuesday: { Breakfast: "Poha, banana", Lunch: "Dal, rice, beans", Snacks: "Fruit chaat", Dinner: "Vegetable pulao, raita" },
    Wednesday: { Breakfast: "Dosa, chutney", Lunch: "Chole, rice, curd", Snacks: "Tea, biscuits", Dinner: "Roti, mixed vegetables" },
    Thursday: { Breakfast: "Upma, tea", Lunch: "Lemon rice, dal", Snacks: "Sprout salad", Dinner: "Chapati, aloo gobi" },
    Friday: { Breakfast: "Aloo paratha, curd", Lunch: "Sambar rice, papad", Snacks: "Chai, pakora", Dinner: "Rice, paneer curry" },
    Saturday: { Breakfast: "Uttapam, chutney", Lunch: "Roti, dal fry", Snacks: "Corn chaat", Dinner: "Vegetable biryani, raita" },
    Sunday: { Breakfast: "Puri, bhaji", Lunch: "Pulao, dal, kheer", Snacks: "Tea, sandwich", Dinner: "Khichdi, curd" },
  },
  timings: { Breakfast: "7:30 – 9 am", Lunch: "12:30 – 2 pm", Snacks: "4:30 – 5 pm", Dinner: "7:30 – 9 pm" },
  location: "Ground floor dining hall",
  notes: "Let the kitchen know before breakfast if you need a packed lunch.",
};

export function PreviewMess({ mess }: { mess: OwnerPreview["mess"] }) {
  const [selected, setSelected] = useState(0);
  const [weekly, setWeekly] = useState(false);
  const kitchen = mess[selected];
  const secondKitchen = kitchen.hostelId === "B";
  const menu = secondKitchen ? {
    ...sharedMenu,
    location: "First floor dining hall",
    timings: { Breakfast: "8 – 9 am", Lunch: "1 – 2 pm", Snacks: "5 – 6 pm", Dinner: "8 – 9 pm" },
  } : sharedMenu;
  const stock = [
    { name: "Rice", unit: "kg", quantity: secondKitchen ? 8 : 12, reorder_at: 5 },
    { name: "Dal", unit: "kg", quantity: secondKitchen ? 1 : 4, reorder_at: 2 },
    { name: "Cooking oil", unit: "L", quantity: secondKitchen ? 4 : 1, reorder_at: 2 },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <label className="relative flex items-center">
          <Building2 aria-hidden="true" className="pointer-events-none absolute left-2 size-4 text-primary" />
          <select aria-label="Demo mess property" className="h-9 cursor-pointer appearance-none rounded-lg border bg-card pl-8 pr-7 text-[13px] font-medium"
            value={kitchen.hostelId} onChange={(event) => setSelected(event.target.selectedIndex)}>
            {mess.map((item) => <option key={item.hostelId} value={item.hostelId}>{item.property}</option>)}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 size-3.5" />
        </label>
        <span className="text-xs text-muted-foreground">{kitchen.residents} tenants</span>
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-xl border bg-card p-1" role="group" aria-label="Mess preview">
        <Button size="sm" variant="ghost" aria-pressed={!weekly} onClick={() => setWeekly(false)}
          className="px-1 text-xs aria-pressed:bg-accent aria-pressed:text-primary">
          <LayoutDashboard aria-hidden="true" />Overview
        </Button>
        <Button size="sm" variant="ghost" aria-pressed={weekly} onClick={() => setWeekly(true)}
          className="px-1 text-xs aria-pressed:bg-accent aria-pressed:text-primary">
          <CalendarDays aria-hidden="true" />Weekly menu
        </Button>
      </div>
      {weekly ? (
        <WeeklyMenu row={{ hostel_id: kitchen.hostelId, menu, is_published: true, updated_at: kitchen.today }} />
      ) : (
        <>
          <div>
            <p className="mb-2 text-xs text-muted-foreground">
              Month to date · {formatDateInIndia(kitchen.today)}
            </p>
            <dl className="cash-flow">
              <div>
                <dt><Utensils aria-hidden="true" />Meals served</dt>
                <dd>{kitchen.served}</dd>
                <dd>{kitchen.prepared} prepared</dd>
              </div>
              <div>
                <dt><IndianRupee aria-hidden="true" />Cost per meal</dt>
                <dd>{kitchen.cost === null ? "—" : rupees(kitchen.cost)}</dd>
                <dd>{rupees(kitchen.paid)} paid</dd>
              </div>
            </dl>
          </div>
          <Card className="rounded-xl p-3">
            <h3 className="mb-2 font-semibold">Today’s meal responses</h3>
            <dl className="divide-y">
              {meals.map((meal) => {
                const { attending, skipping, unanswered } = kitchen.responses[meal];
                return (
                  <div key={meal} className="flex flex-wrap items-center justify-between gap-1 py-2 last:pb-0">
                    <dt><MealLabel meal={meal} /></dt>
                    <dd className="text-right text-xs">
                      <span className="font-medium text-primary">{attending} attending</span>
                      <span className="block text-muted-foreground">{skipping} skipping{unanswered > 0 && " · " + unanswered + " pending"}</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </Card>
          <Card className="rounded-xl p-3">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <Package className="size-4 text-primary" aria-hidden="true" />Kitchen stock
            </h3>
            <dl className="divide-y text-[13px]">
              {stock.map((item) => (
                <div key={item.name} className="flex items-center justify-between gap-1 py-2 last:pb-0">
                  <dt>{item.name}</dt>
                  <dd>{isLowStock(item) && <span className="mr-2 text-xs font-medium text-warning">Low</span>}
                    {item.quantity} {item.unit}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </>
      )}
    </div>
  );
}
