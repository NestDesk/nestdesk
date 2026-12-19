import { Suspense } from "react";
import { Skeleton } from "../ui/skeleton";
import { PricingPlans } from "./PricingPlans";
import "../subscriptions/plan-picker.css";

function PricingPlaceholder() {
  return (
    <div role="status" aria-label="Loading plans" className="plan-picker">
      <Skeleton className="h-14 w-full max-w-sm rounded-xl" />
      <div className="tier-grid">
        {[1, 2, 3].map((key) => <Skeleton key={key} className="h-80 rounded-2xl" />)}
      </div>
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-20 rounded-2xl" />
    </div>
  );
}

export function PricingSection({ userId }: { userId?: string }) {
  return (
    <div id="pricing" className="bg-muted/20">
      <div className="mx-auto max-w-7xl tabular-nums [container:workspace/inline-size]">
        <Suspense fallback={<PricingPlaceholder />}>
          <PricingPlans userId={userId} />
        </Suspense>
      </div>
    </div>
  );
}
