import { Skeleton } from "../../../components/ui/skeleton";
import { ExpenseSkeleton } from "../../../components/expenses/ExpenseLedger";
import "./expenses.css";

export default function Loading() {
  return (
    <div className="grid gap-3">
      <Skeleton className="h-11 w-full max-w-sm" />
      <Skeleton className="h-20 w-full rounded-xl" />
      <Skeleton className="h-9 w-full" />
      <ExpenseSkeleton />
    </div>
  );
}
