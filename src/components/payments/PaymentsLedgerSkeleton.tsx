import { Skeleton } from "../ui/skeleton";

export function PaymentsLedgerSkeleton() {
  return (
    <div role="status" aria-label="Loading payments" className="divide-y overflow-hidden rounded-xl border bg-card">
      <div className="bg-muted/50 px-3 py-3"><Skeleton className="h-4 w-40" /></div>
      {[0, 1, 2, 3, 4].map((index) => (
        <div key={index} className="flex items-center gap-5 px-3 py-3.5">
          <Skeleton className="mr-auto h-4 w-1/3" />
          <Skeleton className="h-4 w-1/6" />
          <Skeleton className="h-4 w-1/6" />
        </div>
      ))}
    </div>
  );
}
