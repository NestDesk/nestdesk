import { Skeleton } from "../ui/skeleton";

export function PaymentsLedgerSkeleton() {
  return (
    <div aria-hidden="true" className="divide-y rounded-2xl border bg-card">
      {[0, 1, 2].map((index) => (
        <div key={index} className="flex items-center justify-between gap-4 px-4 py-5 sm:px-5">
          <div className="w-1/2 space-y-2">
            <Skeleton className="h-4 w-full max-w-40" />
            <Skeleton className="h-3 w-3/5 max-w-28" />
          </div>
          <Skeleton className="h-7 w-20" />
        </div>
      ))}
    </div>
  );
}
