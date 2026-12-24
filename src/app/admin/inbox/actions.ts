"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminPage } from "../../../lib/admin/access";
import { casePageLink, caseStatuses, caseTeams, priorities, teams } from "../../../lib/admin/cases";
import { createAdminClient } from "../../../lib/supabase/admin";

const base = z.object({
  note: z.string().trim().max(1000),
  due: z.union([z.literal(""), z.iso.date()]),
});
const create = base.extend({
  id: z.string().uuid(),
  title: z.string().trim().min(4).max(160),
  team: z.enum(teams),
  priority: z.enum(priorities),
  owner: z.string().uuid().optional(),
  tenant: z.string().uuid().optional(),
  order: z.string().uuid().optional(),
});
const change = base.extend({
  id: z.string().uuid(),
  version: z.string().max(50),
  status: z.enum(caseStatuses),
  action: z.enum(["claim", "release", "update"]),
});

function failed() {
  redirect("/admin/inbox?error=1");
}

function saved(id: string) {
  revalidatePath("/admin/inbox");
  revalidatePath("/admin");
  redirect(casePageLink(id));
}

export async function createCase(form: FormData) {
  const { user, role, permissions } = await requireAdminPage("inbox");
  const parsed = create.safeParse(Object.fromEntries(form));
  if (!parsed.success) return failed();
  const { id, title, team, priority, owner, tenant, order, note, due } = parsed.data;
  if (
    !caseTeams(role).includes(team) ||
    (tenant && (owner || team === "finance" || !permissions.includes("customers")))
  )
    return failed();
  const admin = createAdminClient();
  if (order) {
    if (team !== "finance" || !owner || !permissions.includes("billing")) return failed();
    const match = await admin
      .from("payment_orders")
      .select("id")
      .eq("id", order)
      .eq("owner_id", owner)
      .maybeSingle();
    if (!match.data) return failed();
  }
  if (tenant) {
    const target = await admin
      .from("tenants")
      .select("id")
      .eq("id", tenant)
      .is("deleted_at", null)
      .maybeSingle();
    if (!target.data) return failed();
  }
  const { error } = await admin.from("admin_cases").insert({
    id,
    title,
    team,
    priority,
    note: note || null,
    owner_id: owner ?? null,
    tenant_id: tenant ?? null,
    order_id: order ?? null,
    created_by: user.id,
    updated_by: user.id,
    assigned_to: form.get("claim") ? user.id : null,
    due_at: due ? due + "T23:59:59+05:30" : null,
  });
  if (error) return failed();
  saved(id);
}

export async function updateCase(form: FormData) {
  const { user, role } = await requireAdminPage("inbox");
  const parsed = change.safeParse(Object.fromEntries(form));
  if (!parsed.success) return failed();
  const { id, version, status, note, due, action } = parsed.data;
  const admin = createAdminClient();
  const { data: row } = await admin
    .from("admin_cases")
    .select("id,team,status,assigned_to,updated_at")
    .in("team", caseTeams(role))
    .eq("id", id)
    .maybeSingle();
  if (
    !row ||
    row.updated_at !== version ||
    (row.assigned_to && row.assigned_to !== user.id && role !== "administrator")
  )
    return failed();
  if (action === "update" && status === "resolved" && !note) redirect(casePageLink(id) + "&error=resolution");
  const edits =
    action === "update"
      ? { status, note: note || null, due_at: due ? due + "T23:59:59+05:30" : null }
      : { assigned_to: action === "claim" ? user.id : null, note: null };
  const { data } = await admin
    .from("admin_cases")
    .update({ ...edits, updated_by: user.id, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("updated_at", version)
    .eq("team", row.team)
    .select("id")
    .maybeSingle();
  if (!data) return failed();
  saved(id);
}
