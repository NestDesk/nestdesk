import { Skeleton } from "../../../components/ui/skeleton";
import { PaymentsLedgerSkeleton } from "../../../components/payments/PaymentsLedgerSkeleton";

export default function PaymentsLoading() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-10 w-full max-w-sm rounded-lg" />
      <Skeleton className="h-16 w-full rounded-xl" />
      <Skeleton className="h-9 w-full rounded-lg" />
      <PaymentsLedgerSkeleton />
    </div>
  );
}
