import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOwnerAccount } from "../auth";
import { toIndianDateString } from "../date";
import { createAdminClient } from "../supabase/admin";
import { readAllPages } from "../supabase/read-all-pages";
import { getAuthenticatedUser } from "../supabase/server";
import { requirePaidPlan } from "../subscription-plans";
import { reportRange, validReportRange, type ReportRange } from "./period";

export type Property = {
  id: string;
  name: string;
  city: string;
  property_code: string | null;
  is_active: boolean;
};

export type ReportScope = ReportRange & {
  admin: ReturnType<typeof createAdminClient>;
  ownerId: string;
  properties: Property[];
  selected: Property[];
  scopedIds: string[];
  hostelNameMap: Map<string, string>;
  today: string;
};

const dates = z.object({ startDate: z.iso.date().optional(), endDate: z.iso.date().optional() });

export async function reportRequest(
  req: NextRequest,
  load: (scope: ReportScope) => Promise<unknown>,
  options?: { includesExpenseDetails: boolean },
) {
  try {
    const user = await getAuthenticatedUser();
    const owner = user && await getOwnerAccount(user.id);
    if (!owner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const params = req.nextUrl.searchParams;
    const parsed = dates.safeParse(Object.fromEntries(params));
    if (!parsed.success) return NextResponse.json({ error: "Invalid report dates." }, { status: 400 });
    const today = toIndianDateString();
    const range = reportRange(parsed.data, today);
    if (!validReportRange(range)) {
      return NextResponse.json({ error: "Invalid date range. Select up to 10 years." }, { status: 400 });
    }

    const admin = createAdminClient();
    // Itemized reports include private Food/Mess bills as well as property costs.
    if (options?.includesExpenseDetails) {
      const denied = await requirePaidPlan(admin, owner.id, "This report");
      if (denied) return denied;
    }
    const query = admin.from("hostels").select("id, name, city, property_code, is_active")
      .eq("owner_id", owner.id).order("name").order("id");
    const properties: Property[] = await readAllPages((from, to) => query.range(from, to));
    const requested = new Set(params.get("hostelIds")?.split(","));
    const selected = requested.size ? properties.filter(({ id }) => requested.has(id)) : properties;
    if (requested.size && selected.length !== requested.size) {
      return NextResponse.json({ error: "A selected property is unavailable. Reset the property filter." }, { status: 400 });
    }
    const data = await load({
      admin, ownerId: owner.id, properties, selected, ...range, today,
      scopedIds: selected.map(({ id }) => id),
      hostelNameMap: new Map(selected.map(({ id, name }) => [id, name])),
    });
    return NextResponse.json({ data }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Could not load report", req.nextUrl.pathname, error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not load this report. Please try again." }, { status: 500 });
  }
}
