import { Skeleton } from "../../../../../components/ui/skeleton";

export default function HostelSetupLoading() {
  return (
    <div role="status" aria-label="Loading floor plan" className="space-y-3">
      <div className="flex items-center gap-3 border-b pb-3">
        <Skeleton className="size-9 rounded-lg" />
        <Skeleton className="h-5 w-2/5" />
        <Skeleton className="ml-auto h-9 w-24 rounded-lg" />
      </div>
      <Skeleton className="h-9 w-1/3" />
      <Skeleton className="h-48 rounded-xl" />
      <Skeleton className="h-12 rounded-xl" />
    </div>
  );
}
