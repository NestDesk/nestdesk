import { CollectionStatement, OccupancyOverview } from "../../../components/layout/OverviewMetrics";
import Link from "next/link";
import { Card } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Building2, ArrowRight, MapPin, AlertCircle, Wrench, Phone } from "lucide-react";
import { getOwnerAccount } from "../../../lib/auth";
import { getAuthenticatedUser } from "../../../lib/supabase/server";
import { readAllPages, readPages } from "../../../lib/supabase/read-all-pages";
import { summarizeDashboardBilling, summarizeDashboardOccupancy } from "../../../lib/dashboard-totals";
import { createAdminClient } from "../../../lib/supabase/admin";
import { formatDateInIndia } from "../../../lib/date";
import {
  formatPlanLabel,
  getEffectivePlan,
  isSubscriptionCurrent,
  normalizeOwnerPlan,
} from "../../../lib/subscriptions";

function formatDateToLocalISO(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

type OccupancySummary = {
  totalRooms: number;
  occupiedRooms: number;
  vacantRooms: number;
  maintenanceRooms: number;
  inactiveRooms: number;
  totalBeds: number;
  occupiedBeds: number;
  vacantBeds: number;
};

type HostelOccupancyRow = {
  id: string;
  name: string;
  totalRooms: number;
  occupiedRooms: number;
  totalBeds: number;
  occupiedBeds: number;
};

export default async function DashboardPage() {
  const user = await getAuthenticatedUser();
  const admin = createAdminClient();

  // Fetch owner's properties with floor counts
  let setupRequired = false;
  let setupProperty: { id: string; name: string } | null = null;
  let hasProperties = false;
  let isPhoneVerified = false;
  let activeCount = 0;
  let inactiveCount = 0;
  let openMaintenanceCount = 0;
  let thisMonthExpenseTotal = 0;
  let thisMonthRentPaid = 0;
  let activeTenantsCount = 0;
  let thisMonthRevenueExpected = 0;
  let currentPlan = "free";
  let subscriptionStatus = "free";
  let subscriptionEndsAt: string | null = null;
  let subscriptionStatusLabel = "Active";
  let previousPlanExpiredNote: string | null = null;
  const occupancySummary: OccupancySummary = {
    totalRooms: 0,
    occupiedRooms: 0,
    vacantRooms: 0,
    maintenanceRooms: 0,
    inactiveRooms: 0,
    totalBeds: 0,
    occupiedBeds: 0,
    vacantBeds: 0,
  };
  let hostelOccupancy: HostelOccupancyRow[] = [];
  const now = new Date();
  const monthStart = formatDateToLocalISO(new Date(now.getFullYear(), now.getMonth(), 1));
  const monthEnd = formatDateToLocalISO(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const nextMonthStart = formatDateToLocalISO(new Date(now.getFullYear(), now.getMonth() + 1, 1));
  const currentMonthRangeLabel = `${formatDateInIndia(monthStart, {
    day: "2-digit",
    month: "short",
  })} – ${formatDateInIndia(monthEnd, {
    day: "2-digit",
    month: "short",
  })}`;

  if (user) {
    const owner = await getOwnerAccount(user.id);

    if (owner) {
      const [subscriptionResult, hostelsResult] = await Promise.all([
        admin
          .from("subscriptions")
          .select("plan, status, ends_at")
          .eq("owner_id", owner.id)
          .order("starts_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        admin
          .from("hostels")
          .select("id, name, is_active")
          .eq("owner_id", owner.id)
          .order("created_at", { ascending: true }),
      ]);

      const currentSubscription = subscriptionResult.data;

      currentPlan = currentSubscription
        ? getEffectivePlan(currentSubscription)
        : normalizeOwnerPlan(owner.plan);
      isPhoneVerified = owner.phone_verified;

      if (currentSubscription) {
        const subscriptionPlan = normalizeOwnerPlan(currentSubscription.plan);
        subscriptionStatus = isSubscriptionCurrent(currentSubscription)
          ? currentSubscription.status
          : "expired";
        subscriptionEndsAt = currentSubscription.ends_at;

        if (subscriptionStatus === "expired" && currentPlan === "free") {
          subscriptionStatusLabel = "Active";
          if (subscriptionPlan !== "free") {
            previousPlanExpiredNote = `${formatPlanLabel(subscriptionPlan)} expired on ${formatDateInIndia(
              currentSubscription.ends_at ?? new Date().toISOString(),
              { day: "2-digit", month: "short", year: "numeric" },
            )}. Downgraded to Free Plan.`;
          }
        } else {
          subscriptionStatusLabel = subscriptionStatus === "free" ? "Active" : subscriptionStatus;
        }
      } else {
        subscriptionStatusLabel = currentPlan === "free" ? "Active" : subscriptionStatus;
      }

      const { data: hostels, error: hostelsError } = hostelsResult;

      if (hostelsError) {
        console.error("[dashboard] failed to load owner hostels", hostelsError);
      }

      if (hostels && hostels.length > 0) {
        hasProperties = true;
        activeCount = hostels.filter((h) => h.is_active).length;
        inactiveCount = hostels.filter((h) => !h.is_active).length;

        const hostelIds = hostels.map((h) => h.id);
        if (hostelIds.length > 0) {
          const firstHostel = hostels[0];
          const residentsQuery = admin
            .from("tenants")
            .select(
              "id, hostel_id, room_id, status, agreed_rent_amount, join_date, rent_start_date, move_out_date",
            )
            .eq("owner_id", owner.id)
            .in("hostel_id", hostelIds)
            .is("deleted_at", null)
            .order("id");
          const residents = readAllPages((from, to) => residentsQuery.range(from, to));
          const roomsQuery = admin
            .from("rooms")
            .select("id, hostel_id, capacity, status")
            .in("hostel_id", hostelIds)
            .is("deleted_at", null)
            .order("id");
          const paidQuery = admin
            .from("payments")
            .select("tenant_id, hostel_id, paid_on, billing_end, amount")
            .in("hostel_id", hostelIds)
            .eq("status", "paid")
            .lte("paid_on", monthEnd)
            .order("id");
          const expenseQuery = admin
            .from("expenses")
            .select("amount")
            .eq("owner_id", owner.id)
            .in("hostel_id", hostelIds)
            .is("deleted_at", null)
            .gte("expense_date", monthStart)
            .lt("expense_date", nextMonthStart)
            .order("id");
          async function sumExpenses() {
            let total = 0;
            for await (const rows of readPages((from, to) => expenseQuery.range(from, to))) {
              for (const row of rows) total += Number(row.amount);
            }
            return total;
          }
          const [floorsResult, occupancy, maintenanceResult, billing, expenses] = await Promise.all([
            admin
              .from("floors")
              .select("id", { count: "exact", head: true })
              .eq("hostel_id", firstHostel.id)
              .is("deleted_at", null),
            Promise.all([residents, readAllPages((from, to) => roomsQuery.range(from, to))]).then(
              ([tenants, rooms]) => summarizeDashboardOccupancy(hostels, tenants, rooms),
            ),
            admin
              .from("maintenance_requests")
              .select("id", { count: "exact", head: true })
              .in("hostel_id", hostelIds)
              .eq("status", "open")
              .is("deleted_at", null),
            residents.then((tenants) =>
              summarizeDashboardBilling(
                tenants,
                readPages((from, to) => paidQuery.range(from, to)),
                monthStart,
                monthEnd,
                nextMonthStart,
              ),
            ),
            sumExpenses(),
          ]);

          if (!floorsResult.count) {
            setupRequired = true;
            setupProperty = { id: firstHostel.id, name: firstHostel.name };
          }

          activeTenantsCount = occupancy.activeTenants;
          for (const row of occupancy.properties) {
            occupancySummary.totalRooms += row.totalRooms;
            occupancySummary.occupiedRooms += row.occupiedRooms;
            occupancySummary.vacantRooms += row.vacantRooms;
            occupancySummary.maintenanceRooms += row.maintenanceRooms;
            occupancySummary.inactiveRooms += row.inactiveRooms;
            occupancySummary.totalBeds += row.totalBeds;
            occupancySummary.occupiedBeds += row.occupiedBeds;
          }
          occupancySummary.vacantBeds = Math.max(
            occupancySummary.totalBeds - occupancySummary.occupiedBeds,
            0,
          );
          hostelOccupancy = occupancy.properties.sort((a, b) => {
            const aRate = a.totalBeds > 0 ? a.occupiedBeds / a.totalBeds : 0;
            const bRate = b.totalBeds > 0 ? b.occupiedBeds / b.totalBeds : 0;
            return bRate - aRate;
          });

          openMaintenanceCount = maintenanceResult.count ?? 0;

          thisMonthRentPaid = billing.received;
          thisMonthRevenueExpected = billing.expected;
          thisMonthExpenseTotal = expenses;
        }
      } else {
        // No properties at all
        setupRequired = true;
      }
    }
  }

  const thisMonthNetCash = thisMonthRentPaid - thisMonthExpenseTotal;
  const bedOccupancyRate =
    occupancySummary.totalBeds > 0
      ? Math.round((occupancySummary.occupiedBeds / occupancySummary.totalBeds) * 100)
      : 0;
  const collectionRate =
    thisMonthRevenueExpected > 0 ? Math.round((thisMonthRentPaid / thisMonthRevenueExpected) * 100) : 0;
  const outstandingAmount = Math.max(thisMonthRevenueExpected - thisMonthRentPaid, 0);

  return (
    <div className="owner-overview">
      {/* ── Top dashboard prompts ─────────────────────────── */}
      <div className="overview-prompt space-y-3">
        {!hasProperties && (
          <div className="rounded-2xl border border-primary/15 bg-accent/70 p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-primary/15">
                  <Building2 className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold leading-tight text-foreground">
                    Welcome to NestDesk — add your first property
                  </h3>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">
                    Add your first property to start managing rooms, tenants, and rent collection.
                  </p>
                </div>
              </div>
              <div className="shrink-0">
                <Button asChild className="rounded-lg px-4 text-sm">
                  <Link href="/hostels/new">
                    Add Property
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        )}

        {!isPhoneVerified && (
          <div className="rounded-2xl border border-warning/20 bg-warning/5 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15">
                  <Phone className="h-4 w-4 text-amber-500" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold leading-tight text-foreground">
                    Verify your phone number
                  </h3>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">
                    Verify your phone on profile to activate properties and receive tenant updates.
                  </p>
                </div>
              </div>
              <div className="shrink-0">
                <Button asChild className="rounded-lg px-4 text-sm">
                  <Link href="/profile">
                    Verify Phone
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {hasProperties && setupRequired && setupProperty && (
        <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-accent/50 p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Complete your property setup</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{setupProperty.name}</span> has no floors
                  or rooms configured yet. Set up the floor plan to start managing tenants.
                </p>
                <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground/70">
                  <MapPin className="h-3 w-3" />
                  Property created — floors &amp; rooms pending
                </div>
              </div>
            </div>
            <div className="shrink-0">
              <Button asChild className="rounded-xl gap-2">
                <Link href={`/hostels/${setupProperty.id}/setup`}>
                  Set Up Floor Plan
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}

      {hasProperties && !setupRequired && inactiveCount > 0 && activeCount === 0 && (
        <div className="relative overflow-hidden rounded-2xl border border-warning/25 bg-warning/5 p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15">
                <AlertCircle className="h-6 w-6 text-amber-500" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">
                  {inactiveCount === 1
                    ? "Your property is inactive"
                    : `All ${inactiveCount} properties are inactive`}
                </h3>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {inactiveCount === 1
                    ? "Your property has been added and the floor plan is ready. Activate it to start accepting tenants and managing rooms."
                    : `You have ${inactiveCount} properties with floor plans ready. Activate them to start accepting tenants and managing rooms.`}
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <Button
                asChild
                variant="outline"
                className="rounded-xl gap-2 border-amber-400/60 text-amber-700 hover:bg-amber-500/10 dark:text-amber-400"
              >
                <Link href="/hostels">
                  Go to My Properties
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}

      {openMaintenanceCount > 0 && (
        <div className="relative overflow-hidden rounded-2xl border border-warning/25 bg-warning/5 p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15">
                <Wrench className="h-6 w-6 text-amber-500" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">
                  {openMaintenanceCount} new maintenance request
                  {openMaintenanceCount === 1 ? "" : "s"}
                </h3>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Tenants have raised new issues. Open maintenance to review, comment, and update
                  statuses.
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <Button asChild className="rounded-xl gap-2">
                <Link href="/maintenance">
                  Open Maintenance
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}

      <CollectionStatement
        period={currentMonthRangeLabel}
        received={thisMonthRentPaid}
        expected={thisMonthRevenueExpected}
        rate={collectionRate}
        outstanding={outstandingAmount}
        expenses={thisMonthExpenseTotal}
        net={thisMonthNetCash}
      />
      <OccupancyOverview
        occupancy={occupancySummary}
        properties={hostelOccupancy}
        rate={bedOccupancyRate}
        tenants={activeTenantsCount}
        action={
          hasProperties ? (
            <Button asChild variant="ghost" size="sm" className="px-2 text-primary">
              <Link href="/hostels">
                Open Room Setup <ArrowRight />
              </Link>
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              No rooms available yet. Complete property setup to view occupancy.
            </p>
          )
        }
      />

      <Card className="subscription-strip px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/15">
              <Building2 className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">Subscription</p>
            </div>
          </div>

          <div className="plan-facts flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2 rounded-lg bg-muted/70 px-2.5 py-1.5">
              <span className="text-xs">Current Plan</span>
              <span className="font-semibold text-foreground">{formatPlanLabel(currentPlan)}</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted/70 px-2.5 py-1.5">
              <span className="text-xs">Status</span>
              <span className="font-semibold uppercase text-foreground">{subscriptionStatusLabel}</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted/70 px-2.5 py-1.5">
              <span className="text-xs">Valid Till</span>
              <span className="font-semibold text-foreground">
                {currentPlan === "free"
                  ? "-"
                  : subscriptionEndsAt
                    ? formatDateInIndia(subscriptionEndsAt, {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })
                    : "-"}
              </span>
            </div>
          </div>

          <div className="shrink-0">
            <Link
              href="/subscriptions"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent px-3 text-[13px] font-medium text-accent-foreground hover:bg-primary/15"
            >
              Manage
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </div>
        </div>
        {previousPlanExpiredNote ? (
          <div className="mt-3 rounded-2xl border border-amber-300/70 bg-amber-50/70 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/10 dark:text-amber-200">
            {previousPlanExpiredNote}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
