import Link from "next/link";
import { z } from "zod";
import { ChevronRight, Plus } from "lucide-react";
import {
  Heading,
  input,
  panel,
  Pager,
  primary,
  SectionTitle,
  Unavailable,
} from "../../../components/admin/AdminUI";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { requireAdminPage } from "../../../lib/admin/access";
import { caseFields, casePageLink, caseStatuses, caseTeams, priorities } from "../../../lib/admin/cases";
import { createAdminClient } from "../../../lib/supabase/admin";
import { formatDateTimeInIndia, toIndianDate } from "../../../lib/date";
import { createCase, updateCase } from "./actions";

const views = {
  open: "All open",
  mine: "Mine",
  unassigned: "Unassigned",
  overdue: "Overdue",
  waiting: "Waiting",
  resolved: "Resolved",
};
const missing = (
  <Unavailable>
    Could not load cases. Check access and the admin operations migration, then refresh.
  </Unavailable>
);
const id = (value?: string) => z.string().uuid().safeParse(value).data;
const dateField = (value = "") => (
  <div>
    <label htmlFor="due">Follow up by</label>
    <AdminInfo
      label="Follow up"
      text="Open cases become overdue at the end of this day in India. Leave blank for no deadline."
    />
    <input type="date" id="due" name="due" defaultValue={value} className={input + " block w-full"} />
  </div>
);
const noteField = (
  <div>
    <label htmlFor="note">Internal note</label>
    <AdminInfo
      label="Internal notes"
      text="Visible to the case team. Do not record identity documents, OTPs, card numbers or passwords. Resolution requires a note."
    />
    <textarea
      id="note"
      name="note"
      maxLength={1000}
      className={input + " block w-full"}
      placeholder="Evidence, next step or resolution"
    />
  </div>
);

export default async function Inbox({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { role, permissions, user } = await requireAdminPage("inbox");
  const admin = createAdminClient();
  const q = await searchParams,
    teams = caseTeams(role);
  const teamAccess = permissions.includes("customers");
  const back = (
    <Link className="text-sm font-medium text-primary" href="/admin/inbox">
      ← All cases
    </Link>
  );
  if (q.new === "1") {
    const owner = id(q.owner),
      tenant = id(q.tenant),
      order = id(q.order);
    if (q.order && (!order || !owner || !permissions.includes("billing")))
      return <Unavailable>Invalid order link.</Unavailable>;
    if ((q.tenant && (!tenant || !teamAccess)) || (q.owner && !owner) || (owner && tenant))
      return <Unavailable>Invalid case link.</Unavailable>;
    const target = owner
      ? await admin.from("owners").select("full_name").eq("id", owner).maybeSingle()
      : tenant
        ? await admin
            .from("tenants")
            .select("full_name")
            .eq("id", tenant)
            .is("deleted_at", null)
            .maybeSingle()
        : null;
    if (target && !target.data)
      return <Unavailable>Customer not available. Reopen the case from their record.</Unavailable>;
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        {back}
        <Heading
          title="New case"
          description={
            target
              ? `${owner ? "Owner" : "Tenant"} · ${target.data?.full_name}`
              : "General case · For customer access, start on an owner or tenant record."
          }
          help="An internal case records the issue, team and next step. No message is sent to the customer."
        />
        <form action={createCase} className={panel + " grid gap-4 p-5 text-sm font-medium"}>
          <input name="id" type="hidden" value={crypto.randomUUID()} />
          {owner && <input name="owner" type="hidden" value={owner} />}
          {tenant && <input name="tenant" type="hidden" value={tenant} />}
          {order && (
            <>
              <input name="order" type="hidden" value={order} />
              <p className="break-all text-xs text-muted-foreground">Linked order: {order}</p>
            </>
          )}
          <label className="grid gap-2">
            Issue summary
            <input
              className={input}
              name="title"
              required
              minLength={4}
              maxLength={160}
              placeholder="What needs attention?"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2">
              Team
              <select
                name="team"
                className={input}
                defaultValue={
                  owner && teams.includes("finance") && q.team === "finance" ? "finance" : undefined
                }
              >
                {teams
                  .filter((t) => (order ? t === "finance" : !tenant || t !== "finance"))
                  .map((t) => (
                    <option key={t}>{t}</option>
                  ))}
              </select>
            </label>
            <label className="grid gap-2">
              Priority
              <select name="priority" className={input} defaultValue="normal">
                {priorities.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          {dateField()}
          {noteField}
          <label className="flex gap-2">
            <input type="checkbox" name="claim" defaultChecked />
            Assign to me
          </label>
          <button className={primary}>Create case</button>
        </form>
      </div>
    );
  }
  if (q.case) {
    const caseId = id(q.case);
    if (!caseId) return <Unavailable>Invalid case reference.</Unavailable>;
    const { data: row, error } = await admin
      .from("admin_cases")
      .select(caseFields)
      .eq("id", caseId)
      .in("team", teams)
      .maybeSingle();
    if (error) return missing;
    if (!row) return <Unavailable>Case unavailable or outside your team.</Unavailable>;
    const { data: events } = await admin
      .from("admin_case_events")
      .select("actor_id,status,assigned_to,note,created_at")
      .eq("case_id", row.id)
      .order("created_at", { ascending: false })
      .limit(50);
    const editable = !row.assigned_to || row.assigned_to === user.id || role === "administrator";
    const owner = row.owner_id;
    const target = owner
      ? await admin.from("owners").select("full_name").eq("id", owner).maybeSingle()
      : row.tenant_id && teamAccess
        ? await admin
            .from("tenants")
            .select("full_name")
            .eq("id", row.tenant_id)
            .is("deleted_at", null)
            .maybeSingle()
        : null;
    const href = owner
      ? teamAccess
        ? "/admin/owners/" + owner
        : "/admin/subscriptions?owner=" + owner
      : "/admin/tenants/" + row.tenant_id;
    const hidden = (
      <>
        <input type="hidden" name="id" value={row.id} />
        <input type="hidden" name="version" value={row.updated_at} />
      </>
    );
    return (
      <div className="space-y-4">
        {back}
        <Heading
          title={row.title}
          description={`${row.team} · ${row.priority} · ${row.status.replace("_", " ")} · ${row.id}`}
          help="Case access is scoped to the assigned team. Releasing or resolving a case ends linked support previews."
        />
        {q.error && <Unavailable>Add a resolution note before closing the case.</Unavailable>}
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <section className={panel + " space-y-4 p-5 text-sm"}>
            {target?.data && (
              <Link className="block font-semibold text-primary" href={href}>
                {target.data.full_name} · {owner ? "Owner" : "Tenant"} →
              </Link>
            )}
            {row.order_id && permissions.includes("billing") && (
              <Link
                className="block break-all text-primary"
                href={"/admin/subscriptions?order=" + row.order_id}
              >
                Review order {row.order_id} →
              </Link>
            )}
            {permissions.includes("viewAs") && target?.data && row.tenant_id && row.status !== "resolved" && (
              <Link
                className="block text-primary"
                href={`/admin/view-as?role=tenant&id=${row.tenant_id}&case=${row.id}`}
              >
                Check read-only preview →
              </Link>
            )}
            <p>Assigned to: {row.assigned_to === user.id ? "You" : row.assigned_to || "Unassigned"}</p>
            {editable ? (
              <>
                <form action={updateCase}>
                  {hidden}
                  <input type="hidden" name="status" value={row.status} />
                  <input type="hidden" name="note" value="" />
                  <input type="hidden" name="due" value="" />
                  <button
                    className="font-medium text-primary"
                    name="action"
                    value={row.assigned_to ? "release" : "claim"}
                  >
                    {row.assigned_to ? "Release assignment" : "Assign to me"}
                  </button>
                </form>
                <form action={updateCase} className="grid gap-4 border-t pt-4">
                  {hidden}
                  <label className="grid gap-1">
                    Status
                    <select className={input} name="status" defaultValue={row.status}>
                      {caseStatuses.map((s) => (
                        <option key={s} value={s}>
                          {s.replace("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                  {dateField(toIndianDate(row.due_at) ?? "")}
                  {noteField}
                  <button name="action" value="update" className={primary}>
                    Save update
                  </button>
                </form>
              </>
            ) : (
              <p className="text-muted-foreground">
                Assigned to another teammate. Only the assignee or administrator can update this case.
              </p>
            )}
          </section>
          <section className={panel}>
            <SectionTitle
              title="Case timeline"
              help="Latest 50 changes, newest first. The short identifier is the staff account that made the update."
            />
            {events === null
              ? missing
              : events.map((e, i) => (
                  <div key={i} className="border-t p-4 text-sm">
                    <p className="font-medium capitalize">
                      {e.status.replace("_", " ")} · {e.assigned_to ? "Assigned" : "Unassigned"}
                    </p>
                    {e.note && <p className="my-1 whitespace-pre-line">{e.note}</p>}
                    <p className="text-xs text-muted-foreground">
                      {formatDateTimeInIndia(e.created_at)} IST ·{" "}
                      {e.actor_id === user.id ? "You" : e.actor_id.slice(0, 8)}
                    </p>
                  </div>
                ))}
          </section>
        </div>
      </div>
    );
  }
  const view = (Object.keys(views).find((k) => k === q.view) ?? "open") as keyof typeof views;
  const page = Math.max(1, Math.min(100000, parseInt(q.page ?? "") || 1));
  let query = admin.from("admin_cases").select(caseFields, { count: "exact" }).in("team", teams);
  query = view === "resolved" ? query.eq("status", "resolved") : query.neq("status", "resolved");
  if (view === "mine") query = query.eq("assigned_to", user.id);
  if (view === "unassigned") query = query.is("assigned_to", null);
  if (view === "overdue") query = query.lt("due_at", new Date().toISOString());
  if (view === "waiting") query = query.eq("status", "waiting");
  const { data, count, error } = await query
    .order("priority", { ascending: false })
    .order("due_at", { nullsFirst: false })
    .order("created_at")
    .order("id")
    .range((page - 1) * 25, page * 25 - 1);
  return (
    <div className="space-y-5">
      <Heading
        title="Inbox"
        description="Support and operational cases for your teams."
        help="Urgent cases come first, followed by the earliest deadlines. Property maintenance requests are separate unless escalated."
      >
        <Link className={primary} href="/admin/inbox?new=1">
          <Plus className="size-4" />
          New case
        </Link>
      </Heading>
      {q.error && (
        <Unavailable>
          Could not save. Check the required fields, team access and latest case state before retrying.
        </Unavailable>
      )}
      <nav className="flex flex-wrap gap-2">
        {Object.entries(views).map(([k, label]) => (
          <Link
            key={k}
            href={`/admin/inbox?view=${k}`}
            className={`rounded-xl border px-3 py-2 text-xs font-medium ${view === k ? "bg-accent text-primary" : "bg-card hover:bg-muted"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {error ? (
        missing
      ) : (
        <section className={panel}>
          {data?.map((row) => (
            <Link
              key={row.id}
              href={casePageLink(row.id)}
              className="flex items-center gap-3 border-b px-4 py-4 last:border-none hover:bg-accent/40"
            >
              <div className="flex-1">
                <p className="text-sm font-semibold">{row.title}</p>
                <p className="mt-1 text-xs capitalize text-muted-foreground">
                  {row.team} · {row.status.replace("_", " ")} ·{" "}
                  {row.assigned_to === user.id ? "Mine" : row.assigned_to ? "Assigned" : "Unassigned"}
                </p>
              </div>
              <div className="text-right text-xs">
                <p className={row.priority === "urgent" ? "font-semibold text-destructive" : "capitalize"}>
                  {row.priority}
                </p>
                <p className="text-muted-foreground">
                  {row.due_at ? "Due " + formatDateTimeInIndia(row.due_at) + " IST" : "No deadline"}
                </p>
              </div>
              <ChevronRight className="size-4" />
            </Link>
          ))}
          {!data?.length && (
            <p className="p-8 text-center text-sm text-muted-foreground">No cases in this view.</p>
          )}
          <Pager page={page} path={`/admin/inbox?view=${view}`} total={count ?? 0} />
        </section>
      )}
    </div>
  );
}
