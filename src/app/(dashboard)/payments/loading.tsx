import { Skeleton } from "../../../components/ui/skeleton";
import { PaymentsLedgerSkeleton } from "../../../components/payments/PaymentsLedgerSkeleton";

export default function PaymentsLoading() {
  return (
    <div className="mx-auto max-w-[90rem] space-y-4 sm:space-y-5">
      <p role="status" className="sr-only">Loading payments</p>
      <Skeleton aria-hidden="true" className="h-11 w-full rounded-xl sm:h-14" />
      <Skeleton aria-hidden="true" className="h-16 w-full rounded-xl sm:h-12 sm:w-96" />
      <Skeleton aria-hidden="true" className="h-72 w-full rounded-2xl lg:h-36" />
      <PaymentsLedgerSkeleton />
    </div>
  );
}
