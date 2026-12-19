import type { NextRequest } from "next/server";
import { loadTickets } from "../../../../lib/reports/loaders";
import { summarizeTickets, ticketState } from "../../../../lib/reports/portfolio";
import { reportRequest } from "../../../../lib/reports/scope";

export function GET(req: NextRequest) {
  return reportRequest(req, async (scope) => {
    const table = await loadTickets(scope, true);
    const properties = new Map(scope.selected.map(({ id, name }) => [id, {
      property: name, total: 0, open: 0, completed: 0, rejected: 0,
    }]));
    for (const request of table) {
      const property = properties.get(request.hostel_id)!;
      property.total++;
      property[ticketState(request.status)]++;
    }
    return { kpis: summarizeTickets(table), chart: [...properties.values()], table };
  });
}
