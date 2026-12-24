import Link from "next/link";
import { z } from "zod";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { Heading, Metric, Pager, panel, SectionTitle, Unavailable } from "../../../components/admin/AdminUI";
import { requireAdminPage } from "../../../lib/admin/access";
import { formatDateTimeInIndia } from "../../../lib/date";
import { createAdminClient } from "../../../lib/supabase/admin";
import { readCountedPage } from "../../../lib/supabase/read-all-pages";

export const dynamic = "force-dynamic";
const path = "/admin/maintenance";
const size = 25;
const filters = {
  open: {
    label: "Open",
    detail: "Awaiting action",
    help: "Requests the property has not yet marked in progress.",
    values: ["open"],
  },
  in_progress: {
    label: "In progress",
    detail: "Being worked on",
    help: "Property staff have acknowledged these requests and work is underway.",
    values: ["in_progress"],
  },
  done: {
    label: "Resolved",
    detail: "Resolved or completed",
    help: "Includes both resolved and completed records. Closed and rejected requests are separate.",
    values: ["resolved", "completed"],
  },
  all: {
    label: "All requests",
    detail: "All recorded statuses",
    help: "Every non-deleted property request, including closed and rejected records. These are not NestDesk support cases.",
    values: [],
  },
  closed: { label: "Closed", values: ["closed"] },
  rejected: { label: "Rejected", values: ["rejected"] },
};

type RequestRow = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  hostel_id: string;
  hostels: { name: string; city: string } | null;
};

export default async function AdminMaintenancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("operations");
  const query = await searchParams;
  const property = z.string().uuid().optional().safeParse(query.property);
  if (!property.success)
    return (
      <Unavailable>
        Invalid property.{" "}
        <Link href={path} className="underline">
          View all properties
        </Link>
      </Unavailable>
    );
  const status =
    typeof query.status === "string" && Object.hasOwn(filters, query.status)
      ? (query.status as keyof typeof filters)
      : "all";
  const oldest = query.sort === "oldest";
  function url(next: keyof typeof filters, reverse = oldest) {
    const params = new URLSearchParams({ status: next, sort: reverse ? "oldest" : "newest" });
    if (property.data) params.set("property", property.data);
    return path + "?" + params;
  }

  const admin = createAdminClient();
  async function count(values: string[]) {
    const request = admin
      .from("maintenance_requests")
      .select("id", { count: "exact", head: true })
      .is("deleted_at", null);
    if (property.data) request.eq("hostel_id", property.data);
    if (values.length) request.in("status", values);
    const { count, error } = await request;
    return error ? null : count;
  }
  const cards = ["open", "in_progress", "done", "all"] as const;
  const list = admin
    .from("maintenance_requests")
    .select("id, title, description, status, created_at, updated_at, hostel_id, hostels(name, city)", {
      count: "exact",
    })
    .is("deleted_at", null)
    .order("created_at", { ascending: oldest })
    .order("id");
  if (property.data) list.eq("hostel_id", property.data);
  if (status !== "all") list.in("status", filters[status].values);
  const pageQuery = (page: number) =>
    readCountedPage(
      (from, to) => list.range(from, to).overrideTypes<RequestRow[], { merge: false }>(),
      (page - 1) * size,
      size,
    );
  const requested = z.coerce.number().int().min(1).max(1_000_000).catch(1).parse(query.page);
  const [totals, result] = await Promise.all([
    Promise.all(cards.map((key) => count(filters[key].values))),
    pageQuery(requested).catch(() => null),
  ]);
  const page = Math.min(requested, Math.max(1, Math.ceil((result?.total ?? 0) / size)));
  const data = result && requested !== page ? await pageQuery(page).catch(() => null) : result;

  return (
    <div className="space-y-5">
      <Heading
        title="Maintenance requests"
        description="Track property repairs separately from NestDesk support cases."
        help="Select a status to filter this list. Expand a request for its description or open the property for context. Repairs are managed by the owner."
      >
        {property.data && (
          <Link className="text-sm font-medium text-primary" href={path}>
            Clear property filter ×
          </Link>
        )}
      </Heading>
      <div className="admin-stats grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map((key, i) => (
          <Metric key={key} {...filters[key]} value={totals[i]} accent={key === status} href={url(key)} />
        ))}
      </div>
      {totals.includes(null) && <Unavailable>Some request counts could not be loaded.</Unavailable>}
      <section className={panel}>
        <SectionTitle
          title={filters[status].label}
          help="Sort by the time the request was first raised. Last updated is the most recent edit, not necessarily the resolution time."
        >
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-primary">
            <Link href={url("closed")}>Closed</Link>
            <Link href={url("rejected")}>Rejected</Link>
            <Link href={url(status, !oldest)}>{oldest ? "Show newest first ↓" : "Show oldest first ↑"}</Link>
          </div>
        </SectionTitle>
        {!data ? (
          <Unavailable>
            Requests are unavailable.{" "}
            <Link href={url(status)} className="underline">
              Retry
            </Link>
          </Unavailable>
        ) : (
          <>
            <div className="overflow-x-auto" tabIndex={0}>
              <table className="data-records w-full text-left text-sm">
                <thead className="border-y bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">
                      Request{" "}
                      <AdminInfo
                        label="Request"
                        text="Expand a title to read the description. Sensitive notes should stay within the case."
                      />
                    </th>
                    <th className="px-4 py-3 font-medium">Property</th>
                    <th className="px-4 py-3 font-medium">
                      Status{" "}
                      <AdminInfo
                        label="Request status"
                        text="Owner-managed repair status. A completed request is not the same as a resolved NestDesk support case."
                      />
                    </th>
                    <th className="px-4 py-3 font-medium">Raised · IST</th>
                    <th className="px-4 py-3 font-medium">Updated · IST</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.rows.map((row) => (
                    <tr key={row.id} className="align-top hover:bg-muted/30">
                      <td data-label="Request" className="max-w-sm break-words px-4 py-3">
                        {row.description ? (
                          <details>
                            <summary className="cursor-pointer font-medium">{row.title}</summary>
                            <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                              {row.description}
                            </p>
                          </details>
                        ) : (
                          row.title
                        )}
                      </td>
                      <td data-label="Property" className="px-4 py-3">
                        <Link
                          href={"/admin/properties/" + row.hostel_id}
                          prefetch={false}
                          className="font-medium text-primary hover:underline"
                        >
                          {row.hostels?.name || "View property"}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted-foreground">{row.hostels?.city}</p>
                      </td>
                      <td data-label="Status" className="px-4 py-3">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium capitalize ${row.status === "open" ? "bg-amber-500/10 text-amber-800 dark:text-amber-300" : row.status === "in_progress" ? "bg-blue-500/10 text-blue-700 dark:text-blue-300" : filters.done.values.includes(row.status) ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}
                        >
                          {row.status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td data-label="Raised" className="px-4 py-3 text-xs text-muted-foreground">
                        {formatDateTimeInIndia(row.created_at)}
                      </td>
                      <td data-label="Updated" className="px-4 py-3 text-xs text-muted-foreground">
                        {formatDateTimeInIndia(row.updated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.total && (
                <p className="px-5 py-10 text-center text-sm text-muted-foreground">
                  No requests match these filters.
                </p>
              )}
            </div>
            <Pager path={url(status)} page={page} total={data.total} size={size} />
          </>
        )}
      </section>
    </div>
  );
}
