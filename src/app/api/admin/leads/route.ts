import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "../../../../lib/admin/access";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { readCountedPage } from "../../../../lib/supabase/read-all-pages";

const statuses = ["fresh", "contacted", "closed", "rejected"] as const;
const querySchema = z.object({
  status: z.enum(statuses).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).max(10_000_000).default(0),
});
const update = z.object({
  id: z.string().uuid(),
  version: z.string().max(50),
  status: z.enum(statuses),
  followUp: z.iso.date().nullable(),
  claim: z.boolean(),
});

export async function GET(request: NextRequest) {
  const { user, denied } = await requireAdmin("leads");
  if (denied) return denied;
  const query = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return NextResponse.json({ error: "Invalid filters." }, { status: 400 });
  const { status, limit, offset } = query.data;
  const admin = createAdminClient();
  try {
    const [page, ...totals] = await Promise.all([
      readCountedPage(
        (from, to) => {
          let q = admin
            .from("sales_leads")
            .select(
              "id, contact_name, contact_email, contact_phone, institution_name, property_count, tenant_count, preferred_timeline, request_type, status, created_at, updated_at, assigned_to, follow_up_on",
              { count: "exact" },
            );
          if (status) q = q.eq("status", status);
          return q.order("created_at", { ascending: false }).order("id").range(from, to);
        },
        offset,
        limit,
      ),
      ...statuses.map((s) =>
        admin.from("sales_leads").select("id", { count: "exact", head: true }).eq("status", s),
      ),
    ]);
    if (totals.some((t) => t.error || t.count === null)) throw new Error("Counts unavailable");
    return NextResponse.json({
      leads: page.rows.map(({ assigned_to, ...row }) => ({
        ...row,
        assigned: !!assigned_to,
        mine: assigned_to === user.id,
      })),
      total: page.total,
      counts: Object.fromEntries(statuses.map((s, i) => [s, totals[i].count])),
    });
  } catch {
    return NextResponse.json(
      { error: "Lead data unavailable. Check the operations migration." },
      { status: 503 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const { user, role, denied } = await requireAdmin("leads");
  if (denied) return denied;
  const body = update.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid lead update." }, { status: 400 });
  const { id, version, status, followUp, claim } = body.data;
  let query = createAdminClient()
    .from("sales_leads")
    .update({
      status,
      follow_up_on: followUp,
      assigned_to: claim ? user.id : null,
      updated_at: new Date().toISOString(),
      updated_by: user.id,
    })
    .eq("id", id)
    .eq("updated_at", version);
  if (role !== "administrator") query = query.or(`assigned_to.is.null,assigned_to.eq.${user.id}`);
  const { data, error } = await query.select("id").maybeSingle();
  if (error || !data)
    return NextResponse.json(
      { error: "The lead changed or belongs to another teammate. Refresh and try again." },
      { status: 409 },
    );
  return NextResponse.json({ success: true });
}
