import type { NextRequest } from "next/server";
import { loadResidents } from "../../../../lib/reports/loaders";
import { addRoom, emptyCapacity, roomReport } from "../../../../lib/reports/residents";
import { reportRequest } from "../../../../lib/reports/scope";

export function GET(req: NextRequest) {
  return reportRequest(req, async (scope) => {
    const view = req.nextUrl.searchParams.get("view");
    const { rooms, residents } = await loadResidents(scope, view === "rows");
    const { table, movements, averageStay } = roomReport(rooms, residents, scope.hostelNameMap, scope, scope.today);
    if (view === "tenants") return { table: movements };
    if (view === "rows") return { table };

    const properties = new Map(scope.selected.map(({ id, name }) => [id, { property: name, ...emptyCapacity() }]));
    const totals = emptyCapacity();
    for (const room of table) {
      addRoom(properties.get(room.hostel_id)!, room);
      addRoom(totals, room);
    }
    const newMoveIns = movements.filter(({ event }) => event === "move_in").length;
    return {
      kpis: {
        ...totals, newMoveIns, moveOuts: movements.length - newMoveIns, avgStayDays: averageStay ?? 0,
        vacancyRate: totals.totalBeds ? Math.round(100 * totals.availableBeds / totals.totalBeds) : 0,
      },
      chart: [...properties.values()], table,
    };
  });
}
