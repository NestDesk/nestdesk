import Link from "next/link";
import { formatDateInIndia } from "../../lib/date";
import type { cohortRange, summarizeActivation } from "../../lib/admin/metrics";
import { panel, SectionTitle, Unavailable } from "./AdminUI";
import { AdminInfo } from "./AdminInfo";

export const activationHelp =
  "First recorded stay activation within seven days of owner signup. Uses 30 complete signup days ending eight days ago. Accounts with missing activation dates are shown separately, not counted as failures.";

export function ActivationPanel({
  data,
  range,
}: {
  data: ReturnType<typeof summarizeActivation> | null;
  range: ReturnType<typeof cohortRange>;
}) {
  const stages = [
    [
      "all",
      "Owner signups",
      data?.total,
      "Accounts created during the signup window. Each has had seven full days to activate.",
    ],
    [
      "property",
      "Has an active property",
      data?.property,
      "Current property status for this group. This can change after the first seven days.",
    ],
    [
      "inventory",
      "Has usable beds",
      data?.inventory,
      "At least one usable room at an active property today. Inactive and maintenance rooms are excluded.",
    ],
    ["activated", "Activated in 7 days", data?.activated, activationHelp],
  ] as const;
  return (
    <section className={panel}>
      <SectionTitle
        title="Owner activation"
        help="Same group of signups in every row. The middle rows show current setup; the last uses first activation dates. Not a historical inventory snapshot."
      />
      <p className="px-5 text-xs text-muted-foreground">
        {formatDateInIndia(range.from)} – {formatDateInIndia(range.through)} · Signup cohort
      </p>
      {!data ? (
        <div className="p-5">
          <Unavailable>Activation data unavailable.</Unavailable>
        </div>
      ) : (
        <div className="space-y-3 px-5 pb-5 pt-4">
          {stages.map(([key, label, count, help]) => (
            <div key={key}>
              <div className="flex items-center text-[13px] font-medium">
                <Link href={`/admin/growth?stage=${key}`} className="hover:text-primary hover:underline">
                  {label}
                </Link>
                <AdminInfo label={label} text={help} />
                <span className="ml-auto tabular-nums">{count}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-brand"
                  style={{ width: data.total ? ((count ?? 0) * 100) / data.total + "%" : "0%" }}
                />
              </div>
            </div>
          ))}
          <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-accent/60 p-3 text-xs font-medium text-accent-foreground">
            <Link href="/admin/growth?stage=missed">{data.missed} missed activation →</Link>
            <Link href="/admin/growth?stage=unknown">{data.unknown} unknown →</Link>
          </div>
        </div>
      )}
    </section>
  );
}
