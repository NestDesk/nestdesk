import { Skeleton } from "./skeleton";

type Layout =
  "dashboard" | "resident" | "list" | "tenants" | "admin" | "properties" | "form" | "charts" | "notices";

function MetricSkeleton() {
  return (
    <div className="min-h-28 space-y-2 rounded-2xl border bg-card p-3">
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-7 w-3/4" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-1/2" />
    </div>
  );
}

export function PortalLoading({ layout = "list" }: { layout?: Layout }) {
  return (
    <div role="status" aria-label="Loading content" className="space-y-4">
      {layout === "dashboard" ? (
        <>
          <div className="collection-statement">
            <Skeleton className="h-44 rounded-2xl" />
            <div className="cash-flow">
              <MetricSkeleton />
              <MetricSkeleton />
            </div>
          </div>
          <div className="occupancy-grid">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
          <Skeleton className="h-20 rounded-2xl" />
        </>
      ) : layout === "resident" ? (
        <>
          <Skeleton className="h-14 w-3/4" />
          <div className="stay-columns">
            <div>
              <Skeleton className="h-64 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
            </div>
            <div>
              <Skeleton className="h-72 rounded-2xl" />
              <Skeleton className="h-48 rounded-2xl" />
            </div>
          </div>
        </>
      ) : layout === "properties" ? (
        <>
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
          <Skeleton className="h-9 rounded-lg" />
          <div className="property-list grid gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))}
          </div>
        </>
      ) : layout === "form" ? (
        <div className="mx-auto max-w-3xl space-y-5 rounded-2xl border bg-card p-5">
          <Skeleton className="h-7 w-40" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-11 rounded-lg" />
            </div>
          ))}
        </div>
      ) : layout === "charts" ? (
        <>
          <Skeleton className="h-24 rounded-2xl" />
          <div className="grid gap-4 lg:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-80 rounded-2xl" />
            ))}
          </div>
        </>
      ) : (
        <>
          {layout === "admin" && (
            <div className="space-y-2">
              <Skeleton className="h-7 w-52" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          )}
          {layout === "tenants" && <Skeleton className="h-11 w-60" />}
          <Skeleton className="h-11 w-full rounded-xl" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-4 rounded-2xl border bg-card p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="size-11 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </div>
              {(layout === "tenants" || layout === "notices") && (
                <Skeleton className="h-20 w-full rounded-xl sm:hidden" />
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
