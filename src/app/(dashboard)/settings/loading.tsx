import { Skeleton } from "../../../components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <div role="status" aria-label="Loading settings" className="space-y-3">
      {[0, 1, 2, 3].map(i => (
        <div key={i} className="flex items-center gap-3 rounded-2xl border bg-card p-4">
          <Skeleton className="size-9" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
