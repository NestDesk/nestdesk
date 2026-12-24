import type { ReactNode } from "react";
import Link from "next/link";
import { z } from "zod";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { input, primary, Pager, panel, SectionTitle, Unavailable } from "../../../components/admin/AdminUI";
import { toIndianDateString } from "../../../lib/date";
import { rangeLabel, validReportRange } from "../../../lib/reports/period";

export type BillingQuery = Record<string, string | string[] | undefined>;
export type View = { label: string; help: string };

export function reportOptions(
  query: BillingQuery,
  base: string,
  views: Record<string, View>,
  focusKeys: string[],
) {
  const today = toIndianDateString();
  const start = typeof query.start === "string" ? query.start : today.slice(0, 7) + "-01";
  const end = typeof query.end === "string" ? query.end : today;
  const dates = { startDate: start, endDate: end };
  const size = [5, 10, 25, 50].includes(Number(query.pageSize)) ? Number(query.pageSize) : 25;
  const requested = Number(query.page);
  const page = Number.isInteger(requested) && requested > 0 && requested <= 1_000_000 ? requested : 1;
  const key = focusKeys.find((k) => query[k] != null);
  const focus = key && z.string().uuid().safeParse(query[key]).data;
  if (!validReportRange(dates) || end > today || (key && !focus)) return null;
  const view = key
    ? "focus"
    : typeof query.view === "string" &&
        query.view !== "focus" &&
        Object.prototype.hasOwnProperty.call(views, query.view)
      ? query.view
      : "receipts";
  function href(next: string, params: Record<string, string> = {}) {
    const search = new URLSearchParams({ start, end, pageSize: String(size), view: next, ...params });
    if (key && focus && next === "focus") search.set(key, focus);
    return base + "?" + search.toString();
  }
  return { base, start, end, today, key, focus, view, views, size, page, href, period: rangeLabel(dates) };
}

type Report = NonNullable<ReturnType<typeof reportOptions>>;

export function ReportError({ path, invalid }: { path: string; invalid?: boolean }) {
  return (
    <Unavailable>
      <span>
        {invalid
          ? "Check the record ID or select a valid date range of less than ten years ending by today."
          : "We couldn’t load all records. Totals are hidden to avoid showing an incomplete report."}{" "}
        <Link className="font-medium underline" href={path}>
          Reload report
        </Link>
      </span>
    </Unavailable>
  );
}

export function ReceiptFilter({ report, help }: { report: Report; help: string }) {
  const { base, start, end, today, size } = report;
  return (
    <form
      action={base}
      method="get"
      key={start + end + size}
      className="flex flex-wrap items-center gap-2 text-sm"
    >
      <div className="inline-flex items-center gap-1 font-medium">
        Receipt period <AdminInfo label="Receipt period" text={help} />
      </div>
      <input type="hidden" name="view" value="receipts" />
      <input type="hidden" name="pageSize" value={size} />
      <input
        className={input}
        aria-label="From date (IST)"
        name="start"
        type="date"
        defaultValue={start}
        max={today}
        required
      />
      <span className="text-muted-foreground">to</span>
      <input
        className={input}
        aria-label="Through date (IST)"
        name="end"
        type="date"
        defaultValue={end}
        max={today}
        required
      />
      <button className={primary}>Show receipts</button>
    </form>
  );
}

export function ReportTable({
  report,
  total,
  page,
  columns,
  rows,
  filters,
  children,
}: {
  report: Report;
  total: number;
  page: number;
  columns: [string, string][];
  rows: { id: string; cells: ReactNode[] }[];
  filters?: Record<string, string>;
  children?: ReactNode;
}) {
  const { view, views, href, size } = report;
  const selected = views[view];
  const path = href(view, filters);
  return (
    <section className={panel}>
      <SectionTitle title={selected.label} help={selected.help}>
        <form method="get" action={report.base} className="flex items-center gap-2 text-xs">
          {Array.from(new URLSearchParams(path.split("?")[1])).map(
            ([name, value]) =>
              name !== "pageSize" && <input key={name} type="hidden" name={name} value={value} />,
          )}
          <label>
            Rows{" "}
            <select
              key={size}
              className="rounded-lg border bg-background p-1.5"
              name="pageSize"
              defaultValue={size}
            >
              {[5, 10, 25, 50].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <button className="min-h-9 px-1 font-medium text-primary">Apply</button>
        </form>
      </SectionTitle>
      <nav aria-label="Report views" className="flex flex-wrap gap-2 px-4 pb-4 sm:px-5">
        {Object.entries(views)
          .filter(([key]) => key !== "focus")
          .map(([key, item]) => (
            <Link
              key={key}
              prefetch={false}
              href={href(key)}
              aria-current={key === view ? "page" : undefined}
              className="rounded-full border px-3 py-2 text-xs font-medium hover:bg-muted aria-[current=page]:border-primary/30 aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
            >
              {item.label}
            </Link>
          ))}
      </nav>
      {children}
      {rows.length ? (
        <div className="overflow-x-auto" tabIndex={0}>
          <table className="data-records w-full border-t text-left text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                {columns.map(([label, text]) => (
                  <th key={label} scope="col" className="whitespace-nowrap px-4 py-2 font-medium">
                    {label} <AdminInfo label={label} text={text} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map(({ id, cells }) => (
                <tr key={id} className="align-top hover:bg-muted/30">
                  {cells.map((cell, i) => (
                    <td className="px-4 py-3" key={columns[i][0]} data-label={columns[i][0]}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="border-t px-5 py-10 text-center text-sm text-muted-foreground">No matching records.</p>
      )}
      <Pager path={path} page={page} total={total} size={size} />
    </section>
  );
}
