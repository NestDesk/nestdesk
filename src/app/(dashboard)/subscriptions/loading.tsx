import { Skeleton } from "../../../components/ui/skeleton";
import "./subscriptions.css";

export default function LoadingSubscriptions() {
  return (
    <div role="status" aria-label="Loading plans and usage" className="subscription-hub">
      <div className="subscription-overview">
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
      </div>
      <Skeleton className="h-12 w-full max-w-sm rounded-xl" />
      <div className="tier-grid">
        {[1, 2, 3].map((key) => <Skeleton key={key} className="h-80 rounded-2xl" />)}
      </div>
    </div>
  );
}
