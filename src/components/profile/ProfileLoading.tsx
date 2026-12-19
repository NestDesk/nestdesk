import { Skeleton } from "../ui/skeleton";
import "./profile.css";

export default function ProfileLoading() {
  return (
    <div className="portal-profile" role="status" aria-label="Loading your profile">
      <Skeleton className="col-span-full h-44 rounded-2xl" />
      <Skeleton className="h-52 rounded-2xl" />
      <Skeleton className="h-52 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
