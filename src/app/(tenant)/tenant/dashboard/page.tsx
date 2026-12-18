import { ValueInfo } from "../../../../components/ui/value-info";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAuthenticatedUser } from "../../../../lib/supabase/server";
import { createAdminClient } from "../../../../lib/supabase/admin";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  Home,
  Megaphone,
  User,
  Wrench,
} from "lucide-react";
import { Button } from "../../../../components/ui/button";
import { ProgressLine } from "../../../../components/layout/OverviewMetrics";
import { formatDateInIndia } from "../../../../lib/date";
import { calculateRent } from "../../../../lib/billing";
import { getTenantProfileCompletion } from "../../../../lib/tenant-profile-completion";

function parseISODate(dateStr: string) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toISODate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addDays(dateStr: string, days: number) {
  const date = parseISODate(dateStr);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

function getMonthEndDate(dateStr: string) {
  const [year, month] = dateStr.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return toISODate(new Date(year, month - 1, lastDay));
}

function formatDateLabel(dateStr: string | null) {
  if (!dateStr) return "-";
  return formatDateInIndia(dateStr, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function calculatePendingCoverage(monthlyRent: number, pendingFrom: string, pendingTo: string) {
  let cursor = parseISODate(pendingFrom);
  const end = parseISODate(pendingTo);
  let total = 0;

  while (cursor <= end) {
    const periodStart = new Date(cursor);
    const monthEnd = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0);
    const periodEnd = monthEnd < end ? monthEnd : end;
    const calc = calculateRent(monthlyRent, toISODate(periodStart), toISODate(periodEnd));
    total += calc.payableAmount;
    cursor = new Date(periodEnd);
    cursor.setDate(cursor.getDate() + 1);
  }

  return Math.round(total * 100) / 100;
}

const STATUS_CONFIG = {
  pending: {
    label: "Pending Approval",
    variant: "secondary" as const,
    icon: Clock,
    color: "text-orange-500",
    badgeClassName:
      "border-orange-500/25 bg-orange-500/10 text-orange-900 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300",
    summary: "Pending approval",
    description: "Your registration is awaiting review from the property owner.",
  },
  active: {
    label: "Active",
    variant: "default" as const,
    icon: CheckCircle2,
    color: "text-emerald-500",
    badgeClassName:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
    summary: "Active live status",
    description: "Your tenant account is currently active and live.",
  },
  moved_out: {
    label: "Moved Out",
    variant: "outline" as const,
    icon: Home,
    color: "text-muted-foreground",
    badgeClassName:
      "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-500/40 dark:bg-slate-500/15 dark:text-slate-300",
    summary: "Moved out",
    description: "Your stay has been marked as moved out for this property.",
  },
  rejected: {
    label: "Rejected",
    variant: "destructive" as const,
    icon: AlertCircle,
    color: "text-destructive",
    badgeClassName:
      "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300",
    summary: "Registration not approved",
    description: "Your account was not approved by the property owner.",
  },
};

async function MaintenanceUsage({
  result,
  limit,
}: {
  result: PromiseLike<{ count: number | null; error: unknown }>;
  limit: number;
}) {
  const { count, error } = await result;
  return error ? (
    "Maintenance usage unavailable"
  ) : (
    <>
      Maintenance Requests used: {count ?? 0}/{limit}
    </>
  );
}

async function LatestNotice({
  result,
}: {
  result: PromiseLike<{ data: { title: string; body: string } | null; error: unknown }>;
}) {
  const { data: notice, error } = await result;
  if (error) return <p className="text-sm text-muted-foreground">Could not load the latest notice.</p>;
  return (
    <div className="mt-2 space-y-2">
      <p className="text-xs text-muted-foreground">Latest notice</p>
      <h3 className="font-medium">{notice?.title ?? "No published notice yet"}</h3>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
        {notice?.body ?? "Your property owner’s latest notice will appear here once it is published."}
      </p>
    </div>
  );
}

export default async function TenantDashboardPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const admin = createAdminClient();
  const { data: tenant } = await admin
    .from("tenants")
    .select(
      "id, full_name, email, phone, status, join_date, rent_start_date, move_out_date, agreed_rent_amount, room_id, hostel_id, occupation_type, institution_name, aadhar_last4, profile_photo_path, govt_id_front_path, govt_id_back_path, alternate_id_path, security_deposit, hostels(name, address, city, state, pincode, property_type), rooms(room_number, capacity)",
    )
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!tenant) redirect("/login");

  const status = tenant.status as keyof typeof STATUS_CONFIG;
  const statusCfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  const StatusIcon = statusCfg.icon;

  // @ts-expect-error supabase nested select
  const room = tenant.rooms as { room_number: string; capacity: number } | null;
  // @ts-expect-error supabase nested select
  const hostel = tenant.hostels as {
    name: string;
    address: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    property_type: string | null;
  } | null;

  const firstName = tenant.full_name.split(" ")[0];
  const memberSince = tenant.join_date
    ? formatDateInIndia(tenant.join_date, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Not available";
  const securityDeposit = tenant.security_deposit != null ? Number(tenant.security_deposit) : null;
  const completion = getTenantProfileCompletion(tenant);
  const maintenanceLimit = 3;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
  const maintenanceRequests = Promise.resolve(
    admin
      .from("maintenance_requests")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenant.id)
      .gte("created_at", monthStart)
      .lt("created_at", monthEnd)
      .is("deleted_at", null),
  );

  const notice = Promise.resolve(
    admin
      .from("notices")
      .select("id, title, body, published_at")
      .eq("hostel_id", tenant.hostel_id)
      .eq("is_published", true)
      .is("deleted_at", null)
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );

  const { data: latestPaid } = await admin
    .from("payments")
    .select("billing_end")
    .eq("tenant_id", tenant.id)
    .eq("status", "paid")
    .not("billing_end", "is", null)
    .order("billing_end", { ascending: false })
    .limit(1)
    .maybeSingle();

  const today = new Date().toISOString().slice(0, 10);
  const effectiveEnd =
    tenant.status === "moved_out" && tenant.move_out_date ? tenant.move_out_date : today;
  const rentStart = tenant.rent_start_date ?? tenant.join_date ?? null;
  const latestPaidEnd = latestPaid?.billing_end ?? null;
  const pendingFrom = latestPaidEnd ? addDays(latestPaidEnd, 1) : rentStart;
  const pendingTo = pendingFrom && pendingFrom <= effectiveEnd ? effectiveEnd : null;
  const pendingAmount =
    pendingFrom && pendingTo && tenant.agreed_rent_amount && tenant.agreed_rent_amount > 0
      ? calculatePendingCoverage(Number(tenant.agreed_rent_amount), pendingFrom, pendingTo)
      : 0;
  const currentMonthEnd = getMonthEndDate(today);
  const billingPeriodEnd =
    pendingFrom && pendingFrom <= currentMonthEnd
      ? tenant.status === "moved_out" && tenant.move_out_date
        ? tenant.move_out_date < currentMonthEnd
          ? tenant.move_out_date
          : currentMonthEnd
        : currentMonthEnd
      : null;
  const billingAmount =
    pendingFrom && billingPeriodEnd && tenant.agreed_rent_amount && tenant.agreed_rent_amount > 0
      ? calculatePendingCoverage(Number(tenant.agreed_rent_amount), pendingFrom, billingPeriodEnd)
      : 0;
  const pendingPeriodLabel =
    pendingFrom && pendingTo ? `${formatDateLabel(pendingFrom)} - ${formatDateLabel(pendingTo)}` : null;
  const billingPeriodLabel =
    pendingFrom && billingPeriodEnd
      ? `${formatDateLabel(pendingFrom)} - ${formatDateLabel(billingPeriodEnd)}`
      : null;

  const hasPendingRent = pendingAmount > 0;

  const account = (
    <section className="stay-section stay-account" aria-labelledby="account-title">
      <div className="stay-heading">
        <h2 id="account-title">Profile completion</h2>
        <Link href="/tenant/profile" className="stay-action">
          <User />
          My Profile <ArrowRight />
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>
          {completion.completeCount}/{completion.totalCount} steps completed
        </span>
        <ValueInfo
          className="font-semibold text-primary"
          label="Profile completion"
          detail="Manage your details and documents in My Profile."
        >
          {completion.percentage}%
        </ValueInfo>
      </div>
      <ProgressLine value={completion.percentage} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 text-xs text-muted-foreground">
          {completion.completeCount !== completion.totalCount ? (
            <p className="text-warning">
              {completion.totalCount - completion.completeCount} step(s) still need attention.
            </p>
          ) : (
            <p className="text-success">Completed</p>
          )}
        </div>
        {completion.completeCount !== completion.totalCount && (
          <Button asChild size="sm">
            <Link href="/tenant/profile">Complete Profile</Link>
          </Button>
        )}
      </div>
    </section>
  );

  const rent = (
    <section className="stay-section stay-rent" aria-labelledby="rent-title">
      <div className="stay-heading">
        <h2 id="rent-title">{hasPendingRent ? "Pending rent" : "Payments"}</h2>
        <Link className="stay-action" href="/tenant/payments">
          <CreditCard />
          {hasPendingRent ? "View payment history" : "View history"} <ArrowRight />
        </Link>
      </div>
      {hasPendingRent && (
        <>
          <dl className="stay-amounts">
            <div>
              <dt>Pending till today</dt>
              <dd>
                <ValueInfo
                  label="Pending till today"
                  detail="Rent not covered by payments through the end date shown, up to today or your move-out date."
                >
                  ₹{pendingAmount.toLocaleString("en-IN")}
                </ValueInfo>
              </dd>
              <dd>{pendingPeriodLabel ?? "-"}</dd>
            </div>
            <div>
              <dt>Billing period amount</dt>
              <dd>
                <ValueInfo
                  label="Billing period amount"
                  detail="Rent for the full period shown, including any remaining days through month-end or your move-out date."
                >
                  ₹{billingAmount.toLocaleString("en-IN")}
                </ValueInfo>
              </dd>
              <dd>{billingPeriodLabel ?? "-"}</dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Contact your property owner to update payment status.
          </p>
        </>
      )}
    </section>
  );

  return (
    <div className="stay-home">
      <header className="stay-header">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Tenant Dashboard</p>
          <h1 className="mt-1 text-2xl font-semibold">Welcome back, {firstName}</h1>
        </div>
        <ValueInfo
          label="Account status"
          detail={statusCfg.summary + " · " + statusCfg.description}
          className={`rounded-full border px-2.5 text-xs font-medium ${statusCfg.badgeClassName}`}
        >
          <span className="flex items-center gap-1.5">
            <StatusIcon className="size-4" />
            {statusCfg.label}
          </span>
        </ValueInfo>
      </header>

      {status === "pending" && (
        <div className="stay-alert border-warning/25 bg-warning/5">
          <Clock className="text-warning" />
          <div>
            <h2>Registration pending approval</h2>
            <p>
              Your registration is waiting for the property owner to review it. You will be notified once
              it is approved.
            </p>
          </div>
        </div>
      )}
      {status === "rejected" && (
        <div className="stay-alert border-destructive/25 bg-destructive/5">
          <AlertCircle className="text-destructive" />
          <div>
            <h2>Registration not approved</h2>
            <p>Please contact the property owner for more information.</p>
          </div>
        </div>
      )}

      <div className="stay-columns">
        <div>
          {status !== "active" && account}
          {rent}
          <section className="stay-section">
            <div className="stay-heading">
              <h2>
                <Megaphone />
                Notices
              </h2>
              <Link href="/tenant/notices" className="stay-action">
                Stay updated <ArrowRight />
              </Link>
            </div>
            <Suspense
              fallback={
                <p role="status" className="text-sm text-muted-foreground">
                  Loading latest notice...
                </p>
              }
            >
              <LatestNotice result={notice} />
            </Suspense>
          </section>
        </div>
        <div>
          <section className="stay-section">
            <div className="stay-heading">
              <h2>
                <Home />
                Property details
              </h2>
              {hostel?.property_type && (
                <span className="text-xs font-semibold uppercase text-muted-foreground">
                  {hostel.property_type}
                </span>
              )}
            </div>
            <h3 className="text-lg font-semibold tracking-tight">
              {hostel?.name ?? "Property details"}
            </h3>
            {hostel?.address && (
              <p className="mt-1 text-sm text-muted-foreground">
                {[hostel.address, hostel.city, hostel.state, hostel.pincode].filter(Boolean).join(", ")}
              </p>
            )}
            <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <CalendarClock className="size-4" />
              Member since: {memberSince}
            </p>
            <dl className="stay-amounts">
              <div>
                <dt>Assigned room</dt>
                <dd>{room ? `Room ${room.room_number}` : "Not assigned yet"}</dd>
                <dd>
                  {room
                    ? `Capacity: ${room.capacity} occupants`
                    : "Room details will appear here once assigned."}
                </dd>
              </div>
              <div>
                <dt>Security deposit</dt>
                <dd>
                  {securityDeposit != null ? (
                    <ValueInfo
                      label="Security deposit"
                      detail="The security deposit amount on record for this stay."
                    >
                      ₹{securityDeposit.toLocaleString("en-IN")}
                    </ValueInfo>
                  ) : (
                    "Not set yet"
                  )}
                </dd>
              </div>
            </dl>
            <div className="stay-heading border-t pt-3">
              <h2>
                <Wrench />
                Maintenance
              </h2>
              <Link href="/tenant/maintenance" className="stay-action">
                Raise requests <ArrowRight />
              </Link>
            </div>
            <div className="text-xs text-muted-foreground">
              <Suspense fallback="Loading maintenance usage...">
                <MaintenanceUsage result={maintenanceRequests} limit={maintenanceLimit} />
              </Suspense>
            </div>
          </section>
          {status === "active" && account}
        </div>
      </div>
    </div>
  );
}
