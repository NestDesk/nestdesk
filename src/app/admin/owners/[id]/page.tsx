import Link from "next/link";
import { notFound } from "next/navigation";
import { Metric, panel, SectionTitle, Unavailable } from "../../../../components/admin/AdminUI";
import {
  contactLabel,
  customerAccess,
  LinkedCases,
  money,
  NewCase,
  PreviewLink,
  RecordFacts,
  RecordHeading,
  recordGrid,
  recordLink,
  recordRow,
} from "../../../../components/admin/CustomerRecord";
import { OwnerTools } from "../../../../components/admin/OwnerTools";
import { toOne } from "../../../../lib/admin/customers";
import { formatDateInIndia as date } from "../../../../lib/date";
import { getCurrentOwnerSubscription } from "../../../../lib/subscription-plans";
import { getEffectivePlan, isSubscriptionCurrent } from "../../../../lib/subscriptions";
import { availableWelcomePaise, getWelcomeCredit } from "../../../../lib/welcome-credit";

export default async function OwnerRecord({ params }: { params: Promise<{ id: string }> }) {
  const access = await customerAccess(params);
  const { admin, id, permissions } = access;
  const { data: owner, error } = await admin
    .from("owners")
    .select(
      "id, full_name, phone, email, phone_verified, onboarding_completed, created_at, unused_credit_paise",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) return <Unavailable>Owner record unavailable. Refresh to retry.</Unavailable>;
  if (!owner) notFound();

  const billing = permissions.includes("billing");
  const [properties, active, pending, term, offer, welcome] = await Promise.all([
    admin
      .from("hostels")
      .select("id, name, city, property_code, is_active", { count: "exact" })
      .eq("owner_id", id)
      .order("name")
      .order("id")
      .limit(10),
    admin
      .from("tenants")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", id)
      .eq("status", "active")
      .is("deleted_at", null),
    admin
      .from("tenants")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", id)
      .eq("status", "pending")
      .is("deleted_at", null),
    getCurrentOwnerSubscription(admin, id),
    billing
      ? admin
          .from("owner_custom_institution_plans")
          .select("custom_institution_plans(name)")
          .eq("owner_id", id)
          .eq("is_active", true)
          .maybeSingle()
      : null,
    billing ? getWelcomeCredit(admin, id).catch(() => undefined) : null,
  ]);
  const current = isSubscriptionCurrent(term.data) ? term.data : null;
  const subscription = "/admin/subscriptions?owner=" + id;
  const propertyList = "/admin/properties?owner=" + id;

  return (
    <div className="space-y-5">
      <RecordHeading
        directory="Owners"
        name={owner.full_name}
        description={contactLabel(owner) + " · Joined " + date(owner.created_at)}
        help="One owner account across all its properties. Setup, current access and payments are separate states. Choose a property below for a scoped preview."
      >
        <OwnerTools id={id} name={owner.full_name} canOffer={permissions.includes("plans")} />
        {permissions.includes("inbox") && <NewCase type="owner" id={id} />}
      </RecordHeading>
      <div className={recordGrid}>
        <Metric
          label="Current access"
          help="Effective plan used by the portal. Includes valid grace periods and credit-funded access, not just cash payments."
          value={term.error ? "Unavailable" : <span className="capitalize">{getEffectivePlan(current)}</span>}
          detail={
            term.error
              ? "Plan lookup failed"
              : current?.ends_at
                ? "Ends " + date(current.ends_at)
                : current
                  ? "No end date"
                  : "No current paid tier"
          }
          href={billing ? subscription : undefined}
          accent
        />
        <Metric
          label="Properties"
          help="All properties, including inactive ones."
          href={propertyList}
          value={properties.error ? "Unavailable" : properties.count}
          detail="Portfolio"
        />
        <Metric
          label="Active stays"
          help="Active tenant records, including those not assigned to a room."
          value={active.error ? "Unavailable" : active.count}
          detail="Across all properties"
          href={"/admin/tenants?status=active&owner=" + id}
        />
        <Metric
          label="Pending stays"
          help="Tenant registrations waiting on owner approval. They do not occupy beds."
          value={pending.error ? "Unavailable" : pending.count}
          detail="Awaiting approval"
          href={"/admin/tenants?status=pending&owner=" + id}
        />
      </div>
      <section className={panel}>
        <SectionTitle
          title="Properties & support access"
          help="First ten properties by name. Select a property to inspect occupancy or use a read-only preview after owner onboarding."
        >
          <Link className={recordLink + " text-sm"} href={propertyList}>
            All properties →
          </Link>
        </SectionTitle>
        {properties.error ? (
          <Unavailable>Property list unavailable.</Unavailable>
        ) : properties.data.length ? (
          properties.data.map((p) => (
            <div key={p.id} className={recordRow}>
              <div>
                <Link href={"/admin/properties/" + p.id} className={recordLink}>
                  {p.name}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {[p.property_code, p.city, p.is_active ? "Active" : "Inactive"].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link className={recordLink} href={"/admin/tenants?property=" + p.id}>
                  Tenants
                </Link>
                {permissions.includes("viewAs") && owner.onboarding_completed && (
                  <PreviewLink owner={id} property={p.id} />
                )}
              </div>
            </div>
          ))
        ) : (
          <p className={recordRow}>No property has been created yet.</p>
        )}
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <RecordFacts
          title="Account diagnostics"
          help="Verification and setup only. Always use the unique owner ID to distinguish similar names."
          facts={[
            ["Owner ID", id],
            ["Mobile", owner.phone_verified ? "Verified" : "Not verified"],
            [
              "Onboarding",
              owner.onboarding_completed ? "Complete" : "Incomplete",
              "Completion does not indicate subscription payment or recent product usage.",
            ],
            [
              "Term status",
              term.error ? "Unavailable" : (current?.status.replace("_", " ") ?? "No current term"),
            ],
            ["Term started", current?.starts_at && date(current.starts_at)],
          ]}
        />
        {billing && (
          <RecordFacts
            title="Company billing"
            help="NestDesk plan purchases and credits, not tenant rent. See the linked orders to inspect funding."
            facts={[
              [
                "Plan offered",
                offer?.error
                  ? "Unavailable"
                  : (toOne(offer?.data?.custom_institution_plans)?.name ?? "No custom offer"),
                "Offering a custom plan does not activate it.",
              ],
              ["Regular credit", money(owner.unused_credit_paise / 100)],
              [
                "Welcome credit available",
                welcome === undefined ? "Unavailable" : money(availableWelcomePaise(welcome) / 100),
                "Unused, unexpired promotional credit only. Subject to plan eligibility.",
              ],
              [
                "Welcome status",
                welcome === undefined
                  ? "Unavailable"
                  : !welcome
                    ? "Not granted"
                    : welcome.usedAt
                      ? "Redeemed " + date(welcome.usedAt)
                      : (availableWelcomePaise(welcome) ? "Expires " : "Expired ") + date(welcome.expiresAt),
              ],
              [
                "Purchase history",
                <Link key="orders" href={subscription} className={recordLink}>
                  All orders →
                </Link>,
              ],
            ]}
          />
        )}
        <LinkedCases type="owner" access={access} />
      </div>
    </div>
  );
}
