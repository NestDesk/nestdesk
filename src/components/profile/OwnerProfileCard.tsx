"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Building2, CalendarDays, CheckCircle2, ChevronRight, ClipboardCheck, Loader2,
  Mail, MapPin, Phone, RefreshCw, Rocket, Settings, ShieldCheck, UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { formatDateInIndia } from "../../lib/date";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { OtpVerificationDialog } from "../ui/otp-verification-dialog";
import { OwnerProfileEditor, type OwnerDetails } from "./OwnerProfileEditor";
import { ProfileHeader, ProfileProgress } from "./ProfileOverview";

type PropertyCounts = { active: number; total: number };

type OwnerProfileCardProps = {
  initial: OwnerDetails;
  email: string;
  avatarUrl: string | null;
  memberSince: string | null;
  onboardingCompleted: boolean;
  phoneVerified: boolean;
  phoneVerifiedAt: string | null;
  properties: PropertyCounts | null;
};

export function ProfileUnavailable({ countsOnly = false }: { countsOnly?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
      <p role="alert" className="text-sm">Could not load {countsOnly ? "property counts" : "your profile"}.</p>
      <Button variant="outline" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        <RefreshCw className={pending ? "animate-spin" : ""} /> Try again
      </Button>
    </Card>
  );
}

function PropertyOverview({ counts }: { counts: PropertyCounts | null }) {
  if (!counts) return <ProfileUnavailable countsOnly />;
  const { active, total } = counts;
  return (
    <Card className="profile-panel profile-completion">
      <h3>My properties</h3>
      {total ? (
        <ProfileProgress percent={Math.round(active / total * 100)} label="Active properties"
          detail={`${active} of your ${total} ${total === 1 ? "property is" : "properties are"} active. This measures property status, not room occupancy.`}>
          <p className="font-semibold">{active} of {total} active</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {total === active ? "All properties active" : `${total - active} inactive`}
          </p>
          <Link href="/hostels" className="overview-link text-sm font-medium text-primary">
            Manage properties <ChevronRight />
          </Link>
        </ProfileProgress>
      ) : (
        <div className="flex flex-1 items-center gap-4 pt-4">
          <Building2 className="size-12 shrink-0 rounded-xl bg-accent p-3 text-primary" />
          <div>
            <p className="text-sm font-medium">No properties yet</p>
            <Link href="/hostels/new" className="overview-link mt-1 text-sm font-medium text-primary">
              Add your first property <ChevronRight />
            </Link>
          </div>
        </div>
      )}
    </Card>
  );
}

function OwnerAddress({ details }: { details: OwnerDetails }) {
  const street = [details.addressLine1, details.addressLine2].filter(Boolean).join(", ");
  return (
    <Card className="profile-panel owner-address">
      <h3><MapPin /> Address</h3>
      <p className="mt-4 text-sm font-medium">{street || "No street address on file"}</p>
      {details.landmark && <p className="mt-1 text-[13px] text-muted-foreground">Landmark: {details.landmark}</p>}
      <dl>
        <div><dt>City</dt><dd>{details.city || "—"}</dd></div>
        <div><dt>State</dt><dd>{details.state || "—"}</dd></div>
        <div><dt>PIN code</dt><dd>{details.pincode || "—"}</dd></div>
      </dl>
    </Card>
  );
}

function OwnerLinks() {
  return (
    <Card className="profile-panel owner-links">
      <h3>Account links</h3>
      <Link href="/subscriptions">
        <Rocket />
        <span>Subscriptions &amp; usage<small>Plans, limits and payment history</small></span>
        <ChevronRight />
      </Link>
      <Link href="/settings">
        <Settings />
        <span>Property settings<small>Billing details, staff and terms</small></span>
        <ChevronRight />
      </Link>
    </Card>
  );
}

export function OwnerProfileCard({
  initial, email, avatarUrl, memberSince, onboardingCompleted, phoneVerified, phoneVerifiedAt, properties,
}: OwnerProfileCardProps) {
  const router = useRouter();
  const [draft, setDraft] = useState<OwnerDetails | null>(null);
  const [busy, setBusy] = useState<"send" | "verify" | "save" | null>(null);
  const [refreshing, startTransition] = useTransition();
  const [challenge, setChallenge] = useState<{ phone: string; reqId?: string } | null>(null);
  const [code, setCode] = useState("");

  const phone = draft?.phone ?? initial.phone;
  const validPhone = /^\d{10}$/.test(phone);
  const verified = phone === initial.phone && phoneVerified;
  const disabled = Boolean(busy) || refreshing;
  const location = [initial.city, initial.state].filter(Boolean).join(", ");
  const detailsChanged = draft && (Object.keys(initial) as (keyof OwnerDetails)[])
    .some((key) => key !== "phone" && draft[key].trim() !== initial[key].trim());

  function refresh() {
    startTransition(() => router.refresh());
  }

  async function sendOtp() {
    if (disabled || !validPhone) return;
    setBusy("send");
    try {
      const response = await fetch("/api/owner/phone-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        toast.error(result.error ?? "Could not send OTP.");
        return;
      }
      setCode("");
      setChallenge({ phone, reqId: result.reqId });
      toast.success(result.devOtpHint ? `DEV OTP: ${result.devOtpHint}` : "OTP sent to your WhatsApp number.");
    } catch {
      toast.error("Could not send OTP. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function verifyOtp() {
    if (disabled || challenge?.phone !== phone || !/^\d{6}$/.test(code)) return;
    setBusy("verify");
    try {
      const response = await fetch("/api/owner/phone-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...challenge, otpCode: code }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        toast.error(result.error ?? "OTP verification failed.");
        return;
      }
      // The verification endpoint saves the phone independently of the profile form.
      setChallenge(null);
      setCode("");
      if (!detailsChanged) setDraft(null);
      toast.success("Phone number verified and saved.");
      refresh();
    } catch {
      toast.error("Could not verify the number. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function saveProfile(details: OwnerDetails) {
    if (disabled || !detailsChanged || !validPhone || details.phone !== initial.phone) return;
    setBusy("save");
    try {
      const response = await fetch("/api/owner/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details),
      });
      const result = await response.json();
      if (!response.ok) {
        toast.error(result.error ?? "Could not update profile.");
        return;
      }
      setDraft(null);
      toast.success("Profile updated.");
      refresh();
    } catch {
      toast.error("Could not save changes. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  const verifyButton = (
    <Button type="button" variant="outline" size="sm" className="text-primary"
      disabled={disabled || !validPhone} onClick={sendOtp}>
      {busy === "send" && <Loader2 className="animate-spin" />}
      {busy === "send" ? "Sending…" : "Verify WhatsApp"}
    </Button>
  );

  return (
    <div className="portal-profile">
      <ProfileHeader
        name={initial.fullName}
        photoUrl={avatarUrl}
        badge={<Badge variant="success" className="gap-1.5 font-medium"><Building2 className="size-3.5" /> Owner</Badge>}
        onEdit={() => setDraft(initial)}
        disabled={disabled}
      >
        {location && <span><MapPin />{location}</span>}
        {memberSince && <span><CalendarDays />Member since {formatDateInIndia(memberSince)}</span>}
      </ProfileHeader>

      <Card className="profile-panel profile-personal">
        <h3><UserRound /> Personal details</h3>
        <dl>
          <div><dt><Mail /> Email address</dt><dd>{email || "Not added"}</dd></div>
          <div><dt><Phone /> Phone number</dt><dd>{initial.phone ? `+91 ${initial.phone}` : "Not added"}</dd></div>
          <div>
            <dt><ClipboardCheck /> Onboarding</dt>
            <dd>{onboardingCompleted ? "Completed" : "Pending"}</dd>
          </div>
          <div>
            <dt><ShieldCheck /> Phone verification</dt>
            <dd>
              {phoneVerified ? (
                <span className="profile-verified">
                  <CheckCircle2 /> Verified{phoneVerifiedAt && ` on ${formatDateInIndia(phoneVerifiedAt)}`}
                </span>
              ) : /^\d{10}$/.test(initial.phone) ? verifyButton : (
                <button type="button" className="text-primary hover:underline" disabled={disabled} onClick={() => setDraft(initial)}>
                  Add phone number
                </button>
              )}
            </dd>
          </div>
        </dl>
      </Card>

      <PropertyOverview counts={properties} />
      <OwnerAddress details={initial} />
      <OwnerLinks />

      {draft && (
        <OwnerProfileEditor
          initial={initial}
          email={email}
          draft={draft}
          onChange={(changes) => setDraft((previous) => previous && { ...previous, ...changes })}
          onClose={() => { if (!disabled && !challenge) setDraft(null); }}
          onSave={saveProfile}
          saving={busy === "save"}
          disabled={disabled}
          detailsChanged={Boolean(detailsChanged)}
          verification={verified ? <span className="profile-verified"><CheckCircle2 /> Verified</span> : verifyButton}
        />
      )}
      <OtpVerificationDialog
        open={Boolean(challenge)}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setChallenge(null);
            setCode("");
          }
        }}
        phone={challenge?.phone ?? phone}
        otpCode={code}
        onOtpChange={setCode}
        onVerify={verifyOtp}
        onResend={sendOtp}
        sendingOtp={busy === "send"}
        verifyingOtp={busy === "verify"}
        otpSent={Boolean(challenge)}
      />
    </div>
  );
}
