import { DashboardOverview } from "../../../components/layout/OverviewMetrics";
import { DashboardInvite } from "../../../components/hostels/DashboardInvite";
import { tenantInvites, type TenantInvite } from "../../../lib/messaging/tenant-invite";
import { OwnerLoadError } from "../../../components/layout/DashboardShell";
import Link from "next/link";
import { Button } from "../../../components/ui/button";
import { Building2, ArrowRight, Gift, MapPin, AlertCircle, Wrench, Phone } from "lucide-react";
import { getOwnerAccountResult } from "../../../lib/auth";
import { getAuthenticatedUser } from "../../../lib/supabase/server";
import { readAllPages, readPages } from "../../../lib/supabase/read-all-pages";
import { summarizeDashboardBilling, summarizeDashboardOccupancy } from "../../../lib/dashboard-totals";
import { createAdminClient } from "../../../lib/supabase/admin";
import { formatDateInIndia, formatDateTimeInIndia } from "../../../lib/date";
import { availableWelcomePaise, getWelcomeCredit, type WelcomeCredit } from "../../../lib/welcome-credit";
import {
  formatPlanAmount,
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

export default async function DashboardPage() {
  const user = await getAuthenticatedUser();
  const admin = createAdminClient();

  // Fetch owner's properties with floor counts
  let setupRequired = false;
  let setupProperty: { id: string; name: string } | null = null;
  let hasProperties = false;
  let invites: TenantInvite[] = [];
  let isPhoneVerified = false;
  let activeCount = 0;
  let inactiveCount = 0;
  let openMaintenanceCount = 0;
  let thisMonthExpenseTotal = 0;
  let thisMonthRentPaid = 0;
  let thisMonthRevenueExpected = 0;
  let currentPlan = "free";
  let subscriptionStatus = "free";
  let subscriptionEndsAt: string | null = null;
  let subscriptionStatusLabel = "Active";
  let previousPlanExpiredNote: string | null = null;
  let welcomeCredit: WelcomeCredit | null = null;
  let overview = summarizeDashboardOccupancy([], [], []);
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
    const { data: owner, error } = await getOwnerAccountResult(user.id);
    if (error) return <OwnerLoadError message="Could not load your owner account." />;

    if (owner) {
      const [subscriptionResult, hostelsResult, credit] = await Promise.all([
        admin
          .from("subscriptions")
          .select("plan, status, ends_at")
          .eq("owner_id", owner.id)
          .order("starts_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        admin
          .from("hostels")
          .select("id, name, is_active, address, city, state, pincode, tenant_join_token, property_code")
          .eq("owner_id", owner.id)
          .order("created_at", { ascending: true }),
        getWelcomeCredit(admin, owner.id).catch(() => null),
      ]);

      if (hostelsResult.error || subscriptionResult.error) {
        return <OwnerLoadError message="Could not load your dashboard." />;
      }

      const currentSubscription = subscriptionResult.data;

      currentPlan = currentSubscription
        ? getEffectivePlan(currentSubscription)
        : normalizeOwnerPlan(owner.plan);
      if (currentPlan === "free" && availableWelcomePaise(credit) > 0) welcomeCredit = credit;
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

      const { data: hostels } = hostelsResult;

      if (hostels && hostels.length > 0) {
        hasProperties = true;
        invites = tenantInvites(hostels);
        activeCount = hostels.filter((h) => h.is_active).length;
        inactiveCount = hostels.filter((h) => !h.is_active).length;

        const hostelIds = hostels.map((h) => h.id);
        if (hostelIds.length > 0) {
          const firstHostel = hostels[0];
          const residentsQuery = admin
            .from("tenants")
            .select(
              "id, full_name, hostel_id, room_id, status, agreed_rent_amount, join_date, rent_start_date, move_out_date",
            )
            .eq("owner_id", owner.id)
            .in("hostel_id", hostelIds)
            .is("deleted_at", null)
            .order("id");
          const residents = readAllPages((from, to) => residentsQuery.range(from, to));
          const roomsQuery = admin
            .from("rooms")
            .select("id, hostel_id, room_number, capacity, status")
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

          overview = occupancy;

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

        {welcomeCredit && (
          <aside className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-card p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <Gift className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-semibold">
                  Your {formatPlanAmount(welcomeCredit.amountPaise)} welcome credit is ready
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Get your first month of Starter free or save on Micro or Pro. Choose Monthly before{" "}
                  <time className="font-medium text-foreground" dateTime={welcomeCredit.expiresAt}>
                    {formatDateTimeInIndia(welcomeCredit.expiresAt)} IST
                  </time>.
                </p>
              </div>
            </div>
            <Button asChild variant="outline" className="shrink-0 rounded-lg">
              <Link href="/subscriptions">Use welcome credit <ArrowRight aria-hidden="true" /></Link>
            </Button>
          </aside>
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

      <DashboardOverview
        period={currentMonthRangeLabel}
        received={thisMonthRentPaid}
        expected={thisMonthRevenueExpected}
        expenses={thisMonthExpenseTotal}
        overview={overview}
        inviteAction={invites.length ? <DashboardInvite invites={invites} /> : null}
        currentPlan={currentPlan}
        status={subscriptionStatusLabel}
        expiresOn={subscriptionEndsAt}
        expiredNote={previousPlanExpiredNote}
      />
    </div>
  );
}
