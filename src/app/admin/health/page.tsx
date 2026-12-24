import Link from "next/link";
import { z } from "zod";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { Heading, Metric, Pager, panel, SectionTitle, Unavailable } from "../../../components/admin/AdminUI";
import { Badge } from "../../../components/ui/badge";
import { requireAdminPage } from "../../../lib/admin/access";
import { toOne } from "../../../lib/admin/customers";
import { formatDateTimeInIndia, toIndianDateString } from "../../../lib/date";
import { rangeLabel, shiftDate } from "../../../lib/reports/period";
import { createAdminClient } from "../../../lib/supabase/admin";
import { readCountedPage } from "../../../lib/supabase/read-all-pages";

export const dynamic = "force-dynamic";

const statuses = ["all", "failed", "sent", "skipped"] as const;
const windows = { "1": "Today", "7": "Last 7 days", "30": "Last 30 days" };
const size = 25;

export default async function HealthPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { permissions } = await requireAdminPage("operations");
  const query = await searchParams;
  const status = z.enum(statuses).catch("all").parse(query.status);
  const days = z.enum(["1", "7", "30"]).catch("1").parse(query.days);
  const page = z.coerce.number().int().min(1).max(1_000_000).catch(1).parse(query.page);
  const endDate = toIndianDateString();
  const startDate = shiftDate(endDate, 1 - Number(days));
  const start = startDate + "T00:00:00+05:30";
  const before = shiftDate(endDate, 1) + "T00:00:00+05:30";
  const href = (state: string, span: string = days) => "/admin/health?days=" + span + "&status=" + state;
  const admin = createAdminClient();

  function reminders(state: "failed" | "sent") {
    return admin
      .from("rent_reminder_logs")
      .select("id", { count: "exact", head: true })
      .eq("status", state)
      .gte("sent_at", start)
      .lt("sent_at", before);
  }

  const [failed, sent, logins, repairs, records] = await Promise.all([
    reminders("failed"),
    reminders("sent"),
    admin
      .from("login_activity")
      .select("id", { count: "exact", head: true })
      .eq("success", false)
      .gte("created_at", start)
      .lt("created_at", before),
    admin
      .from("maintenance_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "open")
      .is("deleted_at", null),
    readCountedPage(
      (from, to) => {
        const list = admin
          .from("rent_reminder_logs")
          .select(
            "id, sent_at, status, tenant_id, hostel_id, tenants(full_name, deleted_at), hostels(name)",
            { count: "exact" },
          )
          .gte("sent_at", start)
          .lt("sent_at", before)
          .order("sent_at", { ascending: false })
          .order("id")
          .range(from, to);
        if (status !== "all") list.eq("status", status);
        return list;
      },
      (page - 1) * size,
      size,
    ).catch(() => null),
  ]);

  return (
    <div className="space-y-5">
      <Heading
        title="System health"
        description={rangeLabel({ startDate, endDate }) + " · India time"}
        help="Recorded signals only. A failed login may be a mistyped password, and a quiet reminder log is not proof that a scheduled job ran."
      >
        <nav aria-label="Activity window" className="flex flex-wrap gap-1">
          {Object.entries(windows).map(([value, title]) => (
            <Link
              key={value}
              href={href(status, value)}
              aria-current={value === days ? "page" : undefined}
              className="rounded-lg border px-3 py-2 text-xs font-medium aria-[current=page]:bg-accent aria-[current=page]:text-primary"
            >
              {title}
            </Link>
          ))}
        </nav>
      </Heading>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          label="Failed reminders"
          help="Rent reminder attempts logged as failed in this period. Review the history and verify the provider result before retrying to avoid duplicate messages."
          href={href("failed")}
          value={failed.count ?? "Unavailable"}
          detail="Recorded failures"
          accent={status === "failed"}
        />
        <Metric
          label="Submitted"
          help="Rent reminders logged as sent. The provider request succeeded, not necessarily delivery to the recipient."
          href={href("sent")}
          value={sent.count ?? "Unavailable"}
          detail="Delivery unconfirmed"
          accent={status === "sent"}
        />
        <Metric
          label="Login failures"
          help="Unsuccessful login attempts logged in this window. Multiple failures can belong to one user. No personal login details are exposed."
          value={logins.count ?? "Unavailable"}
          detail="Logged attempts only"
        />
        <Metric
          label="Open maintenance"
          help="Current non-deleted property requests still marked open. Excludes in-progress repairs and internal support cases. Not limited by the date selector."
          href="/admin/maintenance?status=open"
          value={repairs.count ?? "Unavailable"}
          detail="Current · All dates"
        />
      </div>
      <section className={panel}>
        <SectionTitle
          title="Rent reminder log"
          help="Each row is a logged outcome, not a distinct tenant. Reminders blocked before submission may not create a log. Notice and maintenance messages are separate."
        >
          <nav aria-label="Reminder result" className="flex flex-wrap gap-1">
            {statuses.map((value) => (
              <Link
                key={value}
                href={href(value)}
                aria-current={value === status ? "page" : undefined}
                className="rounded-lg px-3 py-2 text-xs font-medium capitalize aria-[current=page]:bg-accent aria-[current=page]:text-primary"
              >
                {value === "sent" ? "Submitted" : value}
              </Link>
            ))}
          </nav>
        </SectionTitle>
        {!records ? (
          <Unavailable>
            Reminder history unavailable.{" "}
            <Link href={href(status)} className="underline">
              Retry
            </Link>
          </Unavailable>
        ) : (
          <>
            {!records.rows.length ? (
              <p className="border-t p-5 text-sm text-muted-foreground">
                No matching reminder logs on this page.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-records w-full text-left text-sm">
                  <thead>
                    <tr className="border-y bg-muted/30 text-xs text-muted-foreground">
                      <th className="px-4 py-2">Time · IST</th>
                      <th className="px-4 py-2">Property</th>
                      <th className="px-4 py-2">Tenant</th>
                      <th className="px-4 py-2">
                        Result{" "}
                        <AdminInfo
                          label="Reminder result"
                          text="Submitted is not a delivery receipt. Failed means a send error was logged; skipped means the send was omitted."
                        />
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {records.rows.map((row) => {
                      const tenant = toOne(row.tenants);
                      const property = toOne(row.hostels);
                      return (
                        <tr key={row.id}>
                          <td className="px-4 py-3" data-label="Time · IST">
                            {formatDateTimeInIndia(row.sent_at)}
                          </td>
                          <td className="px-4 py-3" data-label="Property">
                            {permissions.includes("customers") && property ? (
                              <Link
                                className="text-primary hover:underline"
                                href={"/admin/properties/" + row.hostel_id}
                              >
                                {property.name}
                              </Link>
                            ) : (
                              "Unavailable"
                            )}
                          </td>
                          <td className="px-4 py-3" data-label="Tenant">
                            {permissions.includes("customers") && tenant && !tenant.deleted_at ? (
                              <Link
                                className="text-primary hover:underline"
                                href={"/admin/tenants/" + row.tenant_id}
                              >
                                {tenant.full_name}
                              </Link>
                            ) : (
                              "Unavailable"
                            )}
                          </td>
                          <td className="px-4 py-3" data-label="Result">
                            <Badge
                              variant={
                                row.status === "failed"
                                  ? "destructive"
                                  : row.status === "sent"
                                    ? "info"
                                    : "secondary"
                              }
                              className="capitalize"
                            >
                              {row.status === "sent" ? "Submitted" : row.status}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Pager path={href(status)} page={page} total={records.total} size={size} />
          </>
        )}
      </section>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Unavailable here: confirmed WhatsApp delivery, scheduled job completion and OTP delivery.
        <AdminInfo
          label="Monitoring coverage"
          text="These require dedicated provider callbacks or job-run records. A zero reminder count cannot establish whether the service was healthy."
        />
      </p>
    </div>
  );
}
