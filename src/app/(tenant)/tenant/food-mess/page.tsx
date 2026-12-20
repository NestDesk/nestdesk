"use client";

import { useState } from "react";
import { Utensils } from "lucide-react";
import { WeeklyMenu } from "../../../../components/food-mess/WeeklyMenu";
import { TenantMealPlan } from "../../../../components/food-mess/TenantMealPlan";
import { todayInIndia, type MessMenuRow } from "../../../../lib/food-mess";
import { messDates } from "../../../../lib/mess-choices";
import { EmptyDirectory, TenantResource } from "../TenantResource";

function TenantMenu({ row }: { row: MessMenuRow }) {
  const dates = messDates();
  const [selected, setSelected] = useState(dates[0]);
  const date = dates.includes(selected) ? selected : dates[0];
  return (
    <div className="grid grid-cols-1 gap-4">
      <WeeklyMenu row={row} day={todayInIndia(new Date(date))}
        onDayChange={(day) => setSelected(dates.find((item) => todayInIndia(new Date(item)) === day) ?? dates[0])} />
      <TenantMealPlan menu={row.menu} dates={dates} date={date} onDateChange={setSelected} />
    </div>
  );
}

export default function TenantFoodMessPage() {
  return (
    <TenantResource<{ menu: MessMenuRow | null; inactive?: boolean; unavailable?: boolean }> resource="food-mess" label="the mess menu">
      {({ menu, inactive, unavailable }) => menu ? <TenantMenu row={menu} /> : (
        <EmptyDirectory icon={Utensils} title={inactive || unavailable ? "Menu unavailable" : "No menu yet"}>
          {inactive ? "The mess menu is available during an active stay."
            : unavailable ? "Food/Mess isn’t available at your property right now. Ask the property owner about meal arrangements."
            : "Your weekly menu will appear here when the property owner publishes it."}
        </EmptyDirectory>
      )}
    </TenantResource>
  );
}
