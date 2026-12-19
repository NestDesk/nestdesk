import type { NextRequest } from "next/server";
import { loadDues, loadResidents } from "../../../../lib/reports/loaders";
import { summarizeDues } from "../../../../lib/reports/portfolio";
import { reportRequest } from "../../../../lib/reports/scope";

export function GET(req: NextRequest) {
  return reportRequest(req, async (scope) => {
    const table = await loadDues(scope, await loadResidents(scope, true));
    return { kpis: summarizeDues(table), table };
  });
}
