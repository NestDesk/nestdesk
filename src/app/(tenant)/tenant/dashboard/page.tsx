import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarDays, ChevronRight, CreditCard, DoorOpen, FileText, Megaphone,
  Phone, ShieldCheck, UserCircle2, Utensils, WalletCards, Wrench,
} from "lucide-react";
import { BuildingMark } from "../../../../components/hostels/setup/BuildingMark";
import { ProgressLine, ProgressRing, rupees } from "../../../../components/layout/OverviewMetrics";
import { TenantUnavailable } from "../../../../components/layout/TenantShell";
import { TenancyBadge } from "../../../../components/tenants/TenancyBadge";
import { AlertBanner } from "../../../../components/ui/alert-banner";
import { Card } from "../../../../components/ui/card";
import { ValueInfo } from "../../../../components/ui/value-info";
import { formatDateInIndia, toIndianDateString } from "../../../../lib/date";
import { PROPERTY_TYPE_LABELS } from "../../../../lib/property-types";
import { getStatusLabel } from "../../../../lib/status-theme";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { getAuthenticatedUser } from "../../../../lib/supabase/server";
import { maintenanceMonth, stayBalances, TENANT_REQUEST_LIMIT, type Stay } from "../../../../lib/tenant-stay";
import { getTenantProfileCompletion } from "../../../../lib/tenant-profile-completion";
import "./dashboard.css";

function RentBalance({ stay, paidThrough, today, failed }: {
  stay: Stay;
  paidThrough: string | null;
  today: string;
  failed: boolean;
}) {
  const start = stay.rent_start_date ?? stay.join_date;
  const movedOut = stay.status === "moved_out";
  const amounts = failed ? null : stayBalances(stay, paidThrough, today);
  if (!amounts) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        {failed ? "Payment history is unavailable. Open Payments to try again."
          : movedOut ? "Final rent details are unavailable."
          : "Your balance will appear once the rent and start date are confirmed."}
      </p>
    );
  }

  const { balance, period } = amounts;
  return (
    <dl className="rent-balances">
      <div>
        <dt>{movedOut ? "Final balance" : "Pending today"}</dt>
        <dd>
          <ValueInfo
            className="received-value"
            label="Pending rent"
            detail="Unpaid rent up to today or your move-out date, prorated by the number of days in each month. Contact your property owner if a payment is missing."
          >
            {rupees(balance.pendingAmount)}
          </ValueInfo>
        </dd>
        <dd>
          {balance.pendingFrom
            ? `${formatDateInIndia(balance.pendingFrom)} – ${formatDateInIndia(balance.pendingTo)}`
            : paidThrough ? `Paid through ${formatDateInIndia(paidThrough)}`
            : start && start > today ? `Starts ${formatDateInIndia(start)}` : "Nothing due"}
        </dd>
      </div>
      {!movedOut && (
        <div>
          <dt>Through month-end</dt>
          <dd>
            <ValueInfo
              className="received-value"
              label="Billing period amount"
              detail="The full unpaid amount through the end of this month. It already includes any rent pending today."
            >
              {rupees(period.pendingAmount)}
            </ValueInfo>
          </dd>
          <dd>
            {period.pendingFrom
              ? `${formatDateInIndia(period.pendingFrom)} – ${formatDateInIndia(period.pendingTo)}`
              : "Nothing due this month"}
          </dd>
        </div>
      )}
    </dl>
  );
}

export default async function TenantDashboardPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const admin = createAdminClient();
  const { data: tenant, error } = await admin
    .from("tenants")
    .select(
      "id, full_name, email, phone, phone_verified, status, join_date, rent_start_date, move_out_date, agreed_rent_amount, hostel_id, occupation_type, institution_name, profile_photo_path, govt_id_front_path, govt_id_back_path, security_deposit, hostels!tenants_hostel_id_fkey(name, address, city, state, pincode, property_type), rooms(room_number, capacity)",
    )
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!tenant) return <TenantUnavailable missing={!error} />;

  const room = Array.isArray(tenant.rooms) ? tenant.rooms[0] : tenant.rooms;
  const hostel = Array.isArray(tenant.hostels) ? tenant.hostels[0] : tenant.hostels;
  const address = [hostel?.address, hostel?.city, hostel?.state, hostel?.pincode].filter(Boolean).join(", ");
  const completion = getTenantProfileCompletion(tenant);
  const today = toIndianDateString();
  const { monthStart, monthEnd } = maintenanceMonth(today);
  const active = tenant.status === "active";
  const hasStay = active || tenant.status === "moved_out";
  const [payments, maintenance, notices] = await Promise.all([
    hasStay ? admin.from("payments")
      .select("billing_end")
      .eq("tenant_id", tenant.id)
      .eq("status", "paid")
      .not("billing_end", "is", null)
      .order("billing_end", { ascending: false })
      .limit(1)
      .maybeSingle() : null,
    admin.from("maintenance_requests")
      .select("id, title, status")
      .eq("tenant_id", tenant.id)
      .gte("created_at", monthStart)
      .lt("created_at", monthEnd)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    // Match /api/tenant/notices: announcements are for active residents only.
    active ? admin.from("notices")
      .select("title, body, published_at, created_at")
      .eq("hostel_id", tenant.hostel_id)
      .eq("is_published", true)
      .is("deleted_at", null)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle() : null,
  ]);

  const notice = notices?.data;
  const requests = maintenance.data ?? [];
  const firstName = tenant.full_name?.trim().split(/\s+/)[0];
  const missing = completion.missingFields;
  const month = formatDateInIndia(today, { month: "long" });
  const needsProfile = missing.length > 0 || !tenant.phone_verified;

  return (
    <div className="owner-overview resident-overview">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">
          Welcome back{firstName && `, ${firstName}`}
        </h2>
        <TenancyBadge status={tenant.status} />
      </header>

      {tenant.status === "pending" && (
        <AlertBanner variant="warning" className="mb-0 text-sm">
          Your registration is waiting for the property owner’s approval.
        </AlertBanner>
      )}
      {tenant.status === "rejected" && (
        <AlertBanner variant="error" className="mb-0 text-sm">
          Your registration wasn’t approved. Contact the property owner for details.
        </AlertBanner>
      )}

      {hasStay && (
        <section className="collection-statement" aria-label="Rent and deposit">
          <div className="rent-reconciliation">
            <div className="statement-period">
              <h3><CreditCard /> Rent balance</h3>
              <Link href="/tenant/payments" className="overview-link text-xs font-medium text-primary">
                Payment history <ChevronRight />
              </Link>
            </div>
            <RentBalance stay={tenant} today={today} paidThrough={payments?.data?.billing_end ?? null} failed={Boolean(payments?.error)} />
          </div>
          <dl className="cash-flow">
            <div>
              <dt><WalletCards /> Monthly rent</dt>
              <dd>{tenant.agreed_rent_amount != null ? rupees(Number(tenant.agreed_rent_amount)) : "—"}</dd>
              <dd>{tenant.rent_start_date ? `From ${formatDateInIndia(tenant.rent_start_date)}` : "Agreed rent"}</dd>
            </div>
            <div>
              <dt><ShieldCheck /> Security deposit</dt>
              <dd>
                {tenant.security_deposit != null ? (
                  <ValueInfo label="Security deposit" detail="The deposit recorded for this stay. It is separate from your rent balance.">
                    {rupees(Number(tenant.security_deposit))}
                  </ValueInfo>
                ) : "—"}
              </dd>
              <dd>{tenant.security_deposit != null ? "On record" : "Not set"}</dd>
            </div>
          </dl>
        </section>
      )}

      <div className="occupancy-grid">
        <section>
          <div className="overview-heading">
            <h3>My stay</h3>
            {hostel?.property_type && <span>{PROPERTY_TYPE_LABELS[hostel.property_type] ?? hostel.property_type}</span>}
          </div>
          <div className="my-4 flex items-start gap-3">
            <BuildingMark floors={3} />
            <div>
              <p className="font-semibold tracking-tight">{hostel?.name ?? "Property not assigned"}</p>
              {address && <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{address}</p>}
            </div>
          </div>
          <p className="stay-detail">
            <DoorOpen />
            {room ? `Room ${room.room_number} · ${room.capacity} ${room.capacity === 1 ? "bed" : "beds"}` : "Room not assigned"}
          </p>
          {tenant.join_date && (
            <p className="stay-detail">
              <CalendarDays /> {tenant.move_out_date
                ? `${formatDateInIndia(tenant.join_date)} – ${formatDateInIndia(tenant.move_out_date)}`
                : `Joined ${formatDateInIndia(tenant.join_date)}`}
            </p>
          )}
          {active && <Link href="/tenant/food-mess" className="overview-link mb-2 text-[13px] font-medium text-primary">
            <Utensils /> Food/Mess <ChevronRight />
          </Link>}
          <div className="occupancy-foot">
            <Link className="overview-link" href="/tenant/support-staff"><Phone /> Support staff <ChevronRight /></Link>
            <Link className="overview-link" href="/tenant/terms"><FileText /> Terms <ChevronRight /></Link>
          </div>
        </section>

        <section>
          <h3>
            <Link className="overview-link" href="/tenant/profile"><UserCircle2 /> My profile <ChevronRight /></Link>
          </h3>
          <div className="occupancy-chart">
            <div className="occupancy-ring">
              <ProgressRing rate={completion.percentage} />
              <ValueInfo label="Profile completion" detail={missing.length ? `Missing: ${missing.join(", ")}.` : "All required details and documents are on file."}>
                {completion.percentage}%
              </ValueInfo>
            </div>
            <div className="space-y-1 text-[13px]">
              <p className="font-semibold">{completion.completeCount} of {completion.totalCount} complete</p>
              <p className="text-muted-foreground">
                {missing.length ? `Missing: ${missing[0]}${missing.length > 1 ? ` +${missing.length - 1} more` : ""}` : "All details on file"}
              </p>
            </div>
          </div>
          <div className="occupancy-foot">
            <span className={tenant.phone_verified ? "text-success" : "text-warning"}>
              {tenant.phone_verified ? "Phone verified" : "Phone not verified"}
            </span>
            <Link className="overview-action" href="/tenant/profile">
              {needsProfile ? "Update profile" : "View profile"} <ChevronRight />
            </Link>
          </div>
        </section>

        <section>
          <div className="overview-heading">
            <h3>
              <Link className="overview-link" href="/tenant/maintenance"><Wrench /> Maintenance <ChevronRight /></Link>
            </h3>
            <span>{month}</span>
          </div>
          {maintenance.error ? (
            <p className="mt-4 text-sm text-muted-foreground">Could not load this month’s requests.</p>
          ) : (
            <>
              <div className="mt-4 space-y-2">
                <p className="text-[13px]">{requests.length} of {TENANT_REQUEST_LIMIT} requests used</p>
                <ProgressLine value={100 * requests.length / TENANT_REQUEST_LIMIT} />
              </div>
              {requests.length ? (
                <ul className="my-4 space-y-2">
                  {requests.map((request) => (
                    <li className="overview-heading text-[13px]" key={request.id}>
                      <p className="truncate">{request.title}</p>
                      <span className="shrink-0 first-letter:uppercase">{getStatusLabel(request.status)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="my-4 text-[13px] text-muted-foreground">No requests this month.</p>}
            </>
          )}
          <div className="occupancy-foot">
            <Link className="overview-action" href="/tenant/maintenance">
              {requests.length || maintenance.error ? "View requests" : "Report an issue"} <ChevronRight />
            </Link>
          </div>
        </section>
      </div>

      {active && (
        <Card className="rounded-[.9rem] p-4 sm:p-5">
          <div className="overview-heading flex-wrap">
            <h3 className="text-sm font-semibold">
              <Link className="overview-link" href="/tenant/notices"><Megaphone /> Latest notice <ChevronRight /></Link>
            </h3>
            {notice && <span>{formatDateInIndia(notice.published_at ?? notice.created_at)}</span>}
          </div>
          {notice ? (
            <div className="mt-3 space-y-1 text-sm">
              <p className="font-medium">{notice.title}</p>
              <p className="line-clamp-2 whitespace-pre-wrap leading-relaxed text-muted-foreground">{notice.body}</p>
              <Link href="/tenant/notices" className="overview-link !mt-2 text-xs font-medium text-primary">Read all notices <ChevronRight /></Link>
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              {notices?.error ? "Could not load the latest notice." : "No notices from your property yet."}
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
