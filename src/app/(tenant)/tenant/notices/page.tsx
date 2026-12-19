"use client";

import { useState } from "react";
import { ArrowUpDown, CalendarDays, Megaphone } from "lucide-react";
import { DirectorySelect, DirectoryToolbar } from "../../../../components/ui/DirectoryToolbar";
import { ListPagination } from "../../../../components/ui/list-pagination";
import { ListCard } from "../../../../components/ui/motion";
import { formatDateInIndia, toIndianDate } from "../../../../lib/date";
import { DirectorySummary, EmptyDirectory, TenantResource } from "../TenantResource";

type Notice = {
  id: string;
  title: string;
  body: string;
  published_at: string | null;
  created_at: string;
};

const pageSize = 10;
const defaults = { search: "", month: "", sort: "newest" };

function NoticeBoard({ notices, inactive }: { notices: Notice[]; inactive?: boolean }) {
  const [filters, setFilters] = useState(defaults);
  const [page, setPage] = useState(1);

  if (inactive || !notices.length) return (
    <EmptyDirectory icon={Megaphone} title={inactive ? "Notices unavailable" : "No notices yet"}>
      {inactive ? "Property notices are available during an active stay." : "Announcements will appear here when your property owner publishes them."}
    </EmptyDirectory>
  );

  const records = notices.map((notice) => {
    const date = notice.published_at ?? notice.created_at;
    return { ...notice, date, month: toIndianDate(date)?.slice(0, 7) };
  });
  const months = Array.from(new Set(records.map((row) => row.month))).sort().reverse();
  const term = filters.search.trim().toLowerCase();
  const changed = Number(!!filters.month) + Number(filters.sort !== defaults.sort);
  const matches = records.filter((row) =>
    (!filters.month || row.month === filters.month) &&
    (!term || [row.title, row.body].some((text) => text.toLowerCase().includes(term))),
  );
  if (filters.sort === "oldest") matches.reverse();
  const start = (page - 1) * pageSize;

  function update(changes: Partial<typeof defaults>) {
    setFilters({ ...filters, ...changes });
    setPage(1);
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <DirectorySummary noun="notice" visible={matches.length} total={records.length}
        reset={changed || filters.search ? () => update(defaults) : undefined} />
      <DirectoryToolbar id="notice-search" label="Property notices" placeholder="Search notices"
        hint="Search titles and messages." searchQuery={filters.search}
        onSearchChange={(search) => update({ search })} changedSettings={changed}>
        <DirectorySelect label="Published" icon={CalendarDays} value={filters.month} onChange={(month) => update({ month })}>
          <option value="">All months</option>
          {months.map((month) => month && (
            <option key={month} value={month}>
              {formatDateInIndia(month + "-01", { month: "long", year: "numeric" })}
            </option>
          ))}
        </DirectorySelect>
        <DirectorySelect label="Sort by" icon={ArrowUpDown} value={filters.sort} onChange={(sort) => update({ sort })}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </DirectorySelect>
      </DirectoryToolbar>

      {!matches.length && (
        <EmptyDirectory icon={Megaphone} title="No matching notices">
          Try another search or reset the filters.
        </EmptyDirectory>
      )}
      {matches.slice(start, start + pageSize).map((notice, index) => (
        <ListCard index={index} key={notice.id} className="rounded-xl p-4 sm:p-5">
          <article>
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
              <h2 className="text-[15px] font-semibold tracking-tight">{notice.title}</h2>
              <time dateTime={notice.date} className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarDays className="size-3.5" /> {formatDateInIndia(notice.date)}
              </time>
            </header>
            <p className="mt-2 max-w-[85ch] whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{notice.body}</p>
          </article>
        </ListCard>
      ))}
      <ListPagination page={page} total={matches.length} pageSize={pageSize} label="Notice pages"
        onPageChange={(next) => {
          setPage(next);
          document.getElementById("notice-search")?.closest("main")?.scrollTo({ top: 0 });
        }} />
    </div>
  );
}

export default function TenantNoticesPage() {
  return (
    <TenantResource<{ notices: Notice[]; inactive?: boolean }> resource="notices" label="property notices">
      {(data) => <NoticeBoard {...data} />}
    </TenantResource>
  );
}
