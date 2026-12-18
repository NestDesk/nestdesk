import { Metric } from "../ui/motion";
import type { TenantSummary } from "./tenant-types";

type PropertyStatusCount = Pick<TenantSummary, "total" | "pending" | "active" | "moved_out"> & {
  name: string;
};

const columns = [
  ["active", "Active"],
  ["pending", "Pending"],
  ["moved_out", "Moved Out"],
  ["total", "Total"],
] as const;

export function TenantsSummary({
  summary,
  hostelsCount,
  propertyStatusCounts,
}: {
  summary: TenantSummary;
  hostelsCount: number;
  propertyStatusCounts: Record<string, PropertyStatusCount>;
}) {
  return (
    <section id="summary-panel" role="tabpanel" aria-labelledby="summary-tab" className="space-y-4">
      <header>
        <h2 className="text-lg font-semibold tracking-tight">Occupancy snapshot</h2>
      </header>
      <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
        <table className="tenant-matrix w-full text-right">
          <caption className="sr-only">Tenants by property and status</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left">
                Property
              </th>
              {columns.map(([key, label]) => (
                <th key={key} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="bg-accent/55">
              <th scope="row">
                {hostelsCount} {hostelsCount === 1 ? "property" : "properties"}
              </th>
              {columns.map(([key, label]) => (
                <td key={key} data-label={label} className="font-semibold">
                  <Metric value={summary[key]} />
                </td>
              ))}
            </tr>
            {Object.entries(propertyStatusCounts).map(([id, property]) => (
              <tr key={id}>
                <th scope="row">{property.name}</th>
                {columns.map(([key, label]) => (
                  <td
                    key={key}
                    data-label={label}
                    className={
                      key === "pending" && property.pending ? "font-semibold text-warning" : undefined
                    }
                  >
                    {property[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
