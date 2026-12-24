import Link from "next/link";
import { requireAdminPage } from "../../../lib/admin/access";
import { loadCohort } from "../../../lib/admin/overview";
import { createAdminClient } from "../../../lib/supabase/admin";
import { formatDateInIndia } from "../../../lib/date";
import { Heading, panel, SectionTitle, Pager, Unavailable } from "../../../components/admin/AdminUI";
import { ActivationPanel, activationHelp } from "../../../components/admin/ActivationPanel";

const stages = {
  all: "All signups",
  property: "Active property",
  inventory: "Usable beds",
  activated: "Activated",
  missed: "Missed 7 days",
  unknown: "Unknown",
};
export default async function Growth({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string; page?: string }>;
}) {
  const { permissions } = await requireAdminPage("leads");
  const { stage: key, page: raw } = await searchParams;
  const stage = (Object.keys(stages).find((k) => k === key) ?? "all") as keyof typeof stages;
  const data = await loadCohort(createAdminClient()).catch(() => null);
  if (!data) return <Unavailable>Could not load the signup cohort. Refresh to retry.</Unavailable>;
  const rows = data.rows.filter(
    (r) =>
      stage === "all" || (stage === "property" || stage === "inventory" ? r[stage] : r.outcome === stage),
  );
  const page = Math.max(1, Math.min(Math.ceil(rows.length / 25), parseInt(raw ?? "") || 1));
  return (
    <div className="space-y-5">
      <Heading
        title="Owner activation"
        help={activationHelp}
        description="Compare current setup with the first recorded activation. A late activation still misses the seven-day target."
      >
        <Link className="text-sm font-medium text-primary" href="/admin/leads">
          Sales leads →
        </Link>
      </Heading>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(17rem,1fr)_2fr]">
        <ActivationPanel data={data.summary} range={data.range} />
        <section className={panel}>
          <SectionTitle
            title={stages[stage]}
            help="Based on retained accounts and stays. Deleted records are excluded. Missing dates on known active or moved-out stays are marked unknown when no on-time activation is recorded."
          />
          <nav className="flex flex-wrap gap-2 px-4 pb-4">
            {Object.entries(stages).map(([key, label]) => (
              <Link
                key={key}
                className={`rounded-xl border px-3 py-2 text-xs ${key === stage ? "bg-accent text-primary" : "hover:bg-muted"}`}
                href={`/admin/growth?stage=${key}`}
              >
                {label}
              </Link>
            ))}
          </nav>
          {rows.slice((page - 1) * 25, page * 25).map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm"
            >
              <div>
                {permissions.includes("customers") ? (
                  <Link href={`/admin/owners/${r.id}`} className="font-semibold text-primary">
                    {r.full_name} →
                  </Link>
                ) : (
                  <strong>{r.full_name}</strong>
                )}
                <p className="text-xs text-muted-foreground">
                  Joined {formatDateInIndia(r.created_at)} ·{" "}
                  {r.inventory ? "Beds ready" : r.property ? "No usable beds" : "No active property"}
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="font-semibold capitalize">{r.outcome}</p>
                {r.first && "First stay " + formatDateInIndia(r.first)}
              </div>
            </div>
          ))}
          {!rows.length && <p className="p-6 text-sm text-muted-foreground">No signups in this group.</p>}
          <Pager total={rows.length} page={page} path={`/admin/growth?stage=${stage}`} />
        </section>
      </div>
    </div>
  );
}
