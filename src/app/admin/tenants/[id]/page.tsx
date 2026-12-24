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
import { toOne } from "../../../../lib/admin/customers";
import { formatDateInIndia as date, toIndianDateString } from "../../../../lib/date";
import { getTenantProfileCompletion } from "../../../../lib/tenant-profile-completion";
import { stayBalances } from "../../../../lib/tenant-stay";

export default async function TenantRecord({ params }: { params: Promise<{ id: string }> }) {
  const access = await customerAccess(params);
  const { id, admin, permissions } = access;
  const { data: stay, error } = await admin
    .from("tenants")
    .select(
      "id, full_name, email, phone, phone_verified, auth_user_id, status, owner_id, hostel_id, created_at, join_date, first_activated_at, rent_start_date, move_out_date, agreed_rent_amount, security_deposit, security_deposit_returned, occupation_type, institution_name, profile_photo_path, govt_id_front_path, govt_id_back_path, owners(full_name), hostels!tenants_hostel_id_fkey(name, owner_id), rooms(room_number, hostel_id)",
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) return <Unavailable>Stay record unavailable. Refresh to retry.</Unavailable>;
  if (!stay) notFound();
  const property = toOne(stay.hostels);
  const room = toOne(stay.rooms);
  const completion = getTenantProfileCompletion(stay);
  const today = toIndianDateString();
  const eligible = stay.status === "active" && !!stay.auth_user_id && property?.owner_id === stay.owner_id;
  const [paid, history, reminders, maintenance] = await Promise.all([
    admin
      .from("payments")
      .select("billing_end")
      .eq("tenant_id", id)
      .eq("hostel_id", stay.hostel_id)
      .eq("status", "paid")
      .not("billing_end", "is", null)
      .order("billing_end", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("payments")
      .select("id, status, paid_on, amount, billing_start, billing_end, receipt_number")
      .eq("tenant_id", id)
      .eq("hostel_id", stay.hostel_id)
      .order("paid_on", { ascending: false })
      .order("id")
      .limit(5),
    admin
      .from("rent_reminder_logs")
      .select("sent_at, status")
      .eq("tenant_id", id)
      .eq("hostel_id", stay.hostel_id)
      .order("sent_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("maintenance_requests")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", id)
      .eq("hostel_id", stay.hostel_id)
      .is("deleted_at", null)
      .in("status", ["open", "in_progress"]),
  ]);
  const paidThrough = paid.data?.billing_end ?? null;
  const balance = paid.error ? null : stayBalances(stay, paidThrough, today);
  const paymentsHref = "/admin/payments?tenant=" + id;
  const hasStay = stay.status === "active" || stay.status === "moved_out";

  return (
    <div className="space-y-5">
      <RecordHeading
        directory="Tenants"
        name={stay.full_name}
        description={contactLabel(stay) + " · Registered " + date(stay.created_at)}
        help="A stay at one property, not a global identity. Contact fields are masked. Personal documents, credentials and OTPs are never displayed."
      >
        {permissions.includes("viewAs") && eligible && <PreviewLink tenant={id} />}
        {permissions.includes("inbox") && <NewCase type="tenant" id={id} />}
      </RecordHeading>
      <nav aria-label="Related records" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <span>
          Owner:{" "}
          <Link className={recordLink} href={"/admin/owners/" + stay.owner_id}>
            {toOne(stay.owners)?.full_name || "View owner"}
          </Link>
        </span>
        <span>
          Property:{" "}
          <Link className={recordLink} href={"/admin/properties/" + stay.hostel_id}>
            {property?.name || "View property"}
          </Link>
        </span>
        <span>{room?.hostel_id === stay.hostel_id ? "Room " + room?.room_number : "No matching room"}</span>
        <Link className={recordLink} href={"/admin/tenants?property=" + stay.hostel_id}>
          Other stays →
        </Link>
      </nav>
      {!eligible && (
        <p className="rounded-xl border bg-muted/30 p-3 text-sm text-muted-foreground">
          {stay.status === "pending"
            ? "Awaiting owner approval. "
            : !stay.auth_user_id
              ? "No linked portal account. "
              : ""}
          A support preview requires an active, linked stay with the correct property owner.
        </p>
      )}
      <div className={recordGrid}>
        <Metric
          label="Stay"
          help="Owner approval and portal login linkage are independent. Only active residents are included in occupancy."
          value={<span className="capitalize">{stay.status.replace("_", " ")}</span>}
          detail={stay.auth_user_id ? "Portal linked" : "No linked login"}
          accent
        />
        <Metric
          label="Monthly rent"
          help="Agreed monthly rent for this stay, excluding deposits and other charges."
          value={money(stay.agreed_rent_amount)}
          detail={"Starts " + date(stay.rent_start_date ?? stay.join_date)}
        />
        <Metric
          label="Paid through"
          help="Furthest billing end date among paid receipts for this stay. The receipt date can differ from the covered month."
          value={paid.error ? "Unavailable" : paidThrough ? date(paidThrough) : "—"}
          detail={
            paid.error
              ? "Check receipt history"
              : paidThrough
                ? "Last covered day"
                : "No paid coverage recorded"
          }
          href={permissions.includes("operations") ? paymentsHref : undefined}
        />
        <Metric
          label="Balance to date"
          help="Prorated unpaid rental coverage up to today in India, or through move-out. Not a penalty or an overdue classification."
          value={balance ? money(balance.balance.pendingAmount) : hasStay ? "Unavailable" : "—"}
          detail={
            balance
              ? "Through " + date(stay.move_out_date || today)
              : hasStay
                ? "Check dates, rent and coverage"
                : "Not an approved stay"
          }
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <RecordFacts
          title="Portal diagnostics"
          help="Only the profile completeness score is shown. No identity images or document numbers are exposed."
          facts={[
            ["Stay ID", id],
            ["Mobile", stay.phone_verified ? "Verified" : "Not verified"],
            [
              "Profile",
              completion.percentage + "% complete",
              "Completeness measures submitted fields. It does not confirm document validity or approval.",
            ],
            [
              "Last reminder",
              reminders.error
                ? "Unavailable"
                : reminders.data
                  ? reminders.data.status + " · " + date(reminders.data.sent_at)
                  : "None recorded",
              "Last recorded rent reminder result. Sent does not confirm delivery.",
            ],
            [
              "Open maintenance",
              maintenance.error ? "Unavailable" : maintenance.count,
              "Open and in-progress requests at the property, separate from NestDesk support cases.",
            ],
          ]}
        />
        <RecordFacts
          title="Stay & deposit"
          help="Dates and amounts recorded by the property. Deposit amounts do not contribute to rent coverage."
          facts={[
            ["First activation", date(stay.first_activated_at)],
            ["Move-in", date(stay.join_date)],
            ["Move-out", date(stay.move_out_date)],
            ["Deposit recorded", money(stay.security_deposit)],
            ["Deposit returned", money(stay.security_deposit_returned)],
          ]}
        />
      </div>
      {permissions.includes("operations") && (
        <section className={panel}>
          <SectionTitle
            title="Latest rent records"
            help="Five most recent entries by recorded payment date. Compare billing dates and status to explain a balance. Disputed payments do not extend coverage."
          >
            <Link href={paymentsHref} className={recordLink + " text-sm"}>
              All rent records →
            </Link>
          </SectionTitle>
          {history.error ? (
            <Unavailable>Receipt history unavailable.</Unavailable>
          ) : history.data.length ? (
            history.data.map((payment) => (
              <Link
                key={payment.id}
                href={"/admin/payments?payment=" + payment.id}
                className={recordRow + " hover:bg-muted/30"}
              >
                <div>
                  <span className={recordLink}>{payment.receipt_number || payment.id.slice(0, 8)}</span>
                  <p className="text-xs text-muted-foreground">
                    Recorded {date(payment.paid_on)} · Covers {date(payment.billing_start)} –{" "}
                    {date(payment.billing_end)}
                  </p>
                </div>
                <span className="font-medium capitalize">
                  {money(payment.amount)} · {payment.status}
                </span>
              </Link>
            ))
          ) : (
            <p className={recordRow}>No payment records for this stay.</p>
          )}
        </section>
      )}
      <LinkedCases access={access} type="tenant" />
    </div>
  );
}
