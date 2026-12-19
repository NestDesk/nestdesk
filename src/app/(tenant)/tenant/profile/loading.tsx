import { Skeleton } from "../../../../components/ui/skeleton";

export default function ProfileLoading() {
  return (
    <div className="resident-profile" role="status" aria-label="Loading your profile">
      <Skeleton className="h-44 rounded-2xl sm:h-36" />
      <div className="resident-body">
        <div className="resident-column">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="min-h-80 rounded-2xl" />
        </div>
        <div className="resident-column">
          <Skeleton className="resident-completion h-32 rounded-2xl" />
          <Skeleton className="min-h-96 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
