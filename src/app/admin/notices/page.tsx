import Link from "next/link";
import { z } from "zod";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { Heading, Metric, Pager, panel, SectionTitle, Unavailable } from "../../../components/admin/AdminUI";
import { requireAdminPage } from "../../../lib/admin/access";
import { formatDateTimeInIndia } from "../../../lib/date";
import { createAdminClient } from "../../../lib/supabase/admin";
import { readCountedPage } from "../../../lib/supabase/read-all-pages";

export const dynamic = "force-dynamic";
const path = "/admin/notices";
const size = 18;
const filters = {
  all: {
    label: "All notices",
    detail: "Published and drafts",
    help: "All non-deleted property notices, not a count of messages sent.",
  },
  published: {
    label: "Published",
    detail: "Visible in the portal",
    help: "Published notices are visible to eligible tenants. Publication does not confirm a WhatsApp delivery or a read.",
  },
  draft: {
    label: "Drafts",
    detail: "Not published",
    help: "Notices currently unpublished. Never send or publish content on behalf of an owner from this list.",
  },
};

type Notice = {
  id: string;
  title: string;
  body: string;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  hostel_id: string;
  owner_id: string;
  hostels: { name: string; city: string } | null;
  owners: { full_name: string } | null;
};

export default async function AdminNoticesPage({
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
  const status = query.status === "published" || query.status === "draft" ? query.status : "all";
  const oldest = query.sort === "oldest";
  function url(next: keyof typeof filters, reverse = oldest) {
    const params = new URLSearchParams({ status: next, sort: reverse ? "oldest" : "newest" });
    if (property.data) params.set("property", property.data);
    return path + "?" + params;
  }

  const admin = createAdminClient();
  async function count(key: keyof typeof filters) {
    const notices = admin.from("notices").select("id", { count: "exact", head: true }).is("deleted_at", null);
    if (property.data) notices.eq("hostel_id", property.data);
    if (key !== "all") notices.eq("is_published", key === "published");
    const { count, error } = await notices;
    return error ? null : count;
  }
  const cards = ["all", "published", "draft"] as const;
  const list = admin
    .from("notices")
    .select(
      "id, title, body, is_published, published_at, created_at, hostel_id, owner_id, hostels(name, city), owners(full_name)",
      { count: "exact" },
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: oldest })
    .order("id");
  if (property.data) list.eq("hostel_id", property.data);
  if (status !== "all") list.eq("is_published", status === "published");
  const pageQuery = (page: number) =>
    readCountedPage(
      (from, to) => list.range(from, to).overrideTypes<Notice[], { merge: false }>(),
      (page - 1) * size,
      size,
    );
  const requested = z.coerce.number().int().min(1).max(1_000_000).catch(1).parse(query.page);
  const [totals, result] = await Promise.all([
    Promise.all(cards.map(count)),
    pageQuery(requested).catch(() => null),
  ]);
  const page = Math.min(requested, Math.max(1, Math.ceil((result?.total ?? 0) / size)));
  const data = result && requested !== page ? await pageQuery(page).catch(() => null) : result;

  return (
    <div className="space-y-5">
      <Heading
        title="Notices"
        description="Review property announcements and publication status."
        help="This is a read-only view of owner communications. It does not send messages. Open a notice to read its full text, or jump to the property or owner."
      >
        {property.data && (
          <Link className="text-sm font-medium text-primary" href={path}>
            Clear property filter ×
          </Link>
        )}
      </Heading>
      <div className="admin-stats grid gap-3 sm:grid-cols-3">
        {cards.map((key, i) => (
          <Metric key={key} {...filters[key]} value={totals[i]} accent={key === status} href={url(key)} />
        ))}
      </div>
      {totals.includes(null) && (
        <Unavailable>Some publication counts are temporarily unavailable.</Unavailable>
      )}
      <section className={panel}>
        <SectionTitle
          title={filters[status].label}
          help="Sort by the date each notice was created. Published cards display their publication time when available. All times are India Standard Time."
        >
          <Link href={url(status, !oldest)} className="text-xs font-medium text-primary">
            {oldest ? "Show newest first ↓" : "Show oldest first ↑"}
          </Link>
        </SectionTitle>
        {!data ? (
          <Unavailable>
            Notices are unavailable.{" "}
            <Link href={url(status)} className="underline">
              Retry
            </Link>
          </Unavailable>
        ) : (
          <>
            {!data.total && (
              <p className="px-5 py-10 text-center text-sm text-muted-foreground">
                No notices match these filters.
              </p>
            )}
            <div className="grid items-start gap-3 px-4 pb-4 sm:grid-cols-2 sm:px-5 xl:grid-cols-3">
              {data.rows.map((notice) => (
                <article key={notice.id} className="min-w-0 space-y-3 rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="inline-flex items-center">
                      <span
                        className={`rounded-full px-2 py-1 font-medium ${notice.is_published ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}
                      >
                        {notice.is_published ? "Published" : "Draft"}
                      </span>
                      <AdminInfo
                        label={notice.is_published ? "Publication status" : "Draft status"}
                        text={notice.is_published ? filters.published.help : filters.draft.help}
                      />
                    </div>
                    <span className="text-right text-muted-foreground">
                      {notice.is_published && notice.published_at
                        ? "Published " + formatDateTimeInIndia(notice.published_at)
                        : "Created " + formatDateTimeInIndia(notice.created_at)}
                    </span>
                  </div>
                  <details className="group break-words">
                    <summary className="cursor-pointer text-sm font-medium">
                      {notice.title}
                      <span className="mt-1 line-clamp-2 text-xs font-normal leading-relaxed text-muted-foreground group-open:hidden">
                        {notice.body}
                      </span>
                    </summary>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                      {notice.body}
                    </p>
                  </details>
                  <div className="space-y-1 border-t pt-3 text-xs">
                    <Link
                      href={"/admin/properties/" + notice.hostel_id}
                      prefetch={false}
                      className="font-medium text-primary hover:underline"
                    >
                      {notice.hostels?.name || "Property"}
                      {notice.hostels?.city && " · " + notice.hostels.city}
                    </Link>
                    <p className="text-muted-foreground">
                      By{" "}
                      <Link
                        href={"/admin/owners/" + notice.owner_id}
                        prefetch={false}
                        className="hover:underline"
                      >
                        {notice.owners?.full_name || "View owner"}
                      </Link>
                    </p>
                  </div>
                </article>
              ))}
            </div>
            <Pager path={url(status)} page={page} total={data.total} size={size} />
          </>
        )}
      </section>
    </div>
  );
}
