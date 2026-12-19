import { Skeleton } from "../../components/ui/skeleton";

export default function AuthLoading() {
  return (
    <div role="status" aria-label="Loading account form" className="space-y-5 rounded-3xl p-5 sm:border sm:bg-card sm:p-8 sm:shadow-soft">
      <Skeleton className="mx-auto size-11 rounded-xl" />
      <Skeleton className="mx-auto h-8 w-48" />
      <Skeleton className="mx-auto h-4 w-3/4" />
      {[0, 1].map(i => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 rounded-xl" />
        </div>
      ))}
      <Skeleton className="h-12 rounded-xl" />
      <Skeleton className="mx-auto h-4 w-3/4" />
    </div>
  );
}
