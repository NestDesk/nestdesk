import Link from "next/link";
import { z } from "zod";
import { Metric, Unavailable } from "../../../components/admin/AdminUI";
import { createAdminClient } from "../../../lib/supabase/admin";
import { formatPlanAmount } from "../../../lib/subscriptions";
import { requireAdminPage } from "../../../lib/admin/access";
import { CreditsClient } from "./CreditsClient";

export const dynamic = "force-dynamic";

export default async function AdminCreditsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { permissions } = await requireAdminPage("credits");
  const owner = z
    .string()
    .uuid()
    .optional()
    .safeParse((await searchParams).owner);
  if (!owner.success)
    return (
      <Unavailable>
        Invalid owner ID.{" "}
        <Link href="/admin/credits" className="underline">
          View all owners
        </Link>
      </Unavailable>
    );
  const { data } = await createAdminClient().rpc("admin_credit_summary");
  return (
    <CreditsClient
      key={owner.data ?? "all"}
      ownerId={owner.data}
      canInspectOwners={permissions.includes("customers")}
    >
      {!data ? (
        <Unavailable>Credit totals unavailable. Check the admin operations migration.</Unavailable>
      ) : (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Metric
            label="Regular credit"
            help="Unused account credit across all owners, excluding separate welcome promotions. The search below does not change these totals."
            value={formatPlanAmount(data.balance)}
            detail={data.accounts + " positive balances"}
          />
          <Metric
            label="Welcome grants"
            help="One-time welcome credits issued since this promotion was enabled, including expired and used grants."
            value={data.promo?.issued}
            detail={data.promo ? "All time" : "Promotion data unavailable"}
          />
          <Metric
            label="Welcome credit used"
            help="Sum of promotional credit actually applied at checkout. This is a discount, not cash received."
            value={data.promo && formatPlanAmount(data.promo.used)}
            detail={data.promo ? data.promo.redeemed + " grants redeemed" : "Unavailable"}
          />
          <Metric
            label="Expiring soon"
            help="Unredeemed welcome grants linked to an owner, expiring within the next seven days."
            value={data.promo?.expiring}
            detail="Next 7 days"
          />
        </div>
      )}
    </CreditsClient>
  );
}
