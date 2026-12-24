import Link from "next/link";
import { z } from "zod";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import {
  Heading,
  input,
  panel,
  Pager,
  primary,
  SectionTitle,
  Unavailable,
} from "../../../components/admin/AdminUI";
import { requireAdminPage } from "../../../lib/admin/access";
import { formatDateTimeInIndia } from "../../../lib/date";
import { createAdminClient } from "../../../lib/supabase/admin";
import { readCountedPage } from "../../../lib/supabase/read-all-pages";

const size = 25;
const root = "/admin/audit";
const uuid = z.string().uuid();
const filters = z
  .object({
    actor: uuid.optional(),
    target: uuid.optional(),
    action: z
      .string()
      .max(90)
      .regex(/^[a-zA-Z0-9_ .:-]+$/)
      .optional(),
    table: z
      .string()
      .max(63)
      .regex(/^[a-zA-Z0-9_]+$/)
      .optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  })
  .refine(({ from, to }) => !from || !to || from <= to);

type Filters = z.infer<typeof filters>;
type EventRow = {
  id: string;
  user_id: string | null;
  owner_id: string | null;
  record_id: string | null;
  case_id: string | null;
  target_id: string | null;
  action: string;
  table_name: string;
  created_at: string;
};

async function loadEvents({ actor, target, action, table, from, to, page }: Filters) {
  const admin = createAdminClient();
  return readCountedPage<EventRow>(
    (first, last) => {
      // Never select the before/after documents, contact information, request
      // headers, IPs or staff notes. Only extract the two preview references.
      let query = admin
        .from("audit_logs")
        .select(
          "id,action,user_id,record_id,owner_id,table_name,created_at,case_id:new_value->>case_id,target_id:new_value->>target_id",
          { count: "exact" },
        )
        .order("created_at", { ascending: false })
        .order("id", { ascending: false });
      if (actor) query = query.eq("user_id", actor);
      if (target) {
        // The UUID validator above excludes PostgREST filter syntax.
        query = query.or(
          ["id", "record_id", "owner_id", "new_value->>case_id", "new_value->>target_id"]
            .map((field) => field + ".eq." + target.toLowerCase())
            .join(","),
        );
      }
      if (action) query = query.ilike("action", "%" + action.replace(/ +/g, "_").replace(/_/g, "\\_") + "%");
      if (table) query = query.eq("table_name", table);
      if (from) query = query.gte("created_at", from + "T00:00:00+05:30");
      if (to) {
        const nextDay = Date.parse(to + "T00:00:00+05:30") + 86_400_000;
        query = query.lt("created_at", new Date(nextDay).toISOString());
      }
      return query.range(first, last).overrideTypes<EventRow[], { merge: false }>();
    },
    (page - 1) * size,
    size,
  );
}

const fields = [
  [
    "action",
    "Action",
    "Use a name or part of an action, such as preview, credit or case. Spaces also match underscores.",
    "e.g. preview",
  ],
  [
    "actor",
    "Actor ID",
    "The exact authentication user ID that performed the action. Missing actors can be automated or older events.",
    "Staff or user UUID",
  ],
  [
    "target",
    "Record or event ID",
    "Match a full event, record, owner, preview target or support case UUID. Click any ID below to filter.",
    "Exact UUID",
  ],
  [
    "table",
    "Source",
    "The exact source table name. Click a source in the event list to isolate its history.",
    "e.g. admin_cases",
  ],
  ["from", "From", "Start of this calendar day in India, inclusive.", ""],
  ["to", "Through", "Includes every event before the next midnight in India.", ""],
] as const;

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("audit");
  const params = await searchParams;
  const values = Object.fromEntries(
    Object.entries(params)
      .filter(([, value]) => typeof value === "string" && value.trim())
      .map(([key, value]) => [key, String(value).trim()]),
  );
  const parsed = filters.safeParse(values);
  const data = parsed.success ? await loadEvents(parsed.data).catch(() => null) : null;
  const qs = new URLSearchParams();
  for (const [key] of fields) if (values[key]) qs.set(key, values[key]);
  const path = qs.size ? root + "?" + qs : root;
  const filtered = (key: string, value: string) => {
    const next = new URLSearchParams(qs);
    next.set(key, value);
    return root + "?" + next;
  };
  function reference(label: string, value: string | null, key = "target") {
    if (!value || !uuid.safeParse(value).success) return null;
    return (
      <div className="my-0.5">
        <span className="mr-1 text-xs text-muted-foreground">{label}</span>
        <Link
          prefetch={false}
          className="break-all font-mono text-[11px] text-primary hover:underline"
          href={filtered(key, value)}
        >
          {value}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Heading
        title="Audit trail"
        description="Trace actions by account, record and time. All times are shown in IST."
        help="Only recorded events appear. Raw payloads, IP addresses, contact details and private notes are intentionally excluded."
      />
      <form action={root} method="get" key={path} className={panel + " space-y-4 p-4 sm:p-5"}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {fields.map(([key, label, help, placeholder]) => (
            <div key={key} className="min-w-0">
              <div className="mb-1 flex items-center gap-1 text-xs font-medium">
                <label htmlFor={"audit-" + key}>{label}</label>
                <AdminInfo label={label} text={help} />
              </div>
              <input
                id={"audit-" + key}
                className={input + " w-full"}
                type={placeholder ? "text" : "date"}
                name={key}
                placeholder={placeholder}
                defaultValue={values[key] ?? ""}
                autoComplete="off"
              />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button className={primary}>Apply filters</button>
          <Link href={root} className="text-sm font-medium text-primary">
            Clear filters
          </Link>
          <Link
            className="text-sm text-muted-foreground hover:underline"
            href="/admin/audit?table=admin_preview_sessions"
          >
            Support previews
          </Link>
          <Link
            className="text-sm text-muted-foreground hover:underline"
            href="/admin/audit?table=admin_staff"
          >
            Staff changes
          </Link>
        </div>
      </form>

      {!parsed.success ? (
        <Unavailable>Check IDs, action, source and dates. Use full UUIDs and a valid date range.</Unavailable>
      ) : !data ? (
        <Unavailable>Audit history could not be loaded. Retry before interpreting the results.</Unavailable>
      ) : (
        <section className={panel}>
          <SectionTitle
            title={data.total.toLocaleString("en-IN") + " matching events"}
            help="Sorted newest first. Actor is the account that acted, not the customer being viewed. Select an ID or source to narrow the history."
          />
          <div className="overflow-x-auto">
            <table className="data-records w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  {["When · IST", "Event", "Actor", "Source & target"].map((col) => (
                    <th key={col} className="px-4 py-3 font-medium">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.rows.map((row) => (
                  <tr key={row.id} className="align-top hover:bg-muted/30">
                    <td data-label="When · IST" className="px-4 py-3 text-xs tabular-nums">
                      <time dateTime={row.created_at}>
                        {formatDateTimeInIndia(row.created_at, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                          hourCycle: "h23",
                        })}
                      </time>
                    </td>
                    <td data-label="Event" className="px-4 py-3">
                      <span className="break-words font-medium capitalize">
                        {row.action.replace(/_/g, " ")}
                      </span>
                      {reference("Event", row.id)}
                    </td>
                    <td data-label="Actor" className="px-4 py-3">
                      {reference("User", row.user_id, "actor") ?? (
                        <span className="text-xs text-muted-foreground">Not recorded</span>
                      )}
                    </td>
                    <td data-label="Source & target" className="px-4 py-3">
                      <Link
                        prefetch={false}
                        className="break-all text-xs font-medium text-primary hover:underline"
                        href={filtered("table", row.table_name)}
                      >
                        {row.table_name}
                      </Link>
                      {reference("Record", row.record_id)}
                      {row.owner_id !== row.record_id && reference("Owner", row.owner_id)}
                      {row.table_name === "admin_preview_sessions" && (
                        <>
                          {reference("Target", row.target_id)}
                          {reference("Case", row.case_id)}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.rows.length && (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">
              {data.total ? "No records on this page." : "No events match these filters."}{" "}
              <Link className="text-primary" href={data.total ? path : root}>
                {data.total ? "First page" : "Clear filters"}
              </Link>
            </p>
          )}
          {!!data.rows.length && <Pager path={path} page={parsed.data.page} total={data.total} size={size} />}
        </section>
      )}
    </div>
  );
}
