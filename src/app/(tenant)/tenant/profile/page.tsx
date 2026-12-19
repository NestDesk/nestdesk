"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  BriefcaseBusiness, Building2, Camera, CheckCircle2, ChevronRight,
  DoorOpen, Eye, FileText, GraduationCap, IdCard, Loader2, LockKeyhole, Mail,
  MapPin, Phone, Save, Upload, UserRound, UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import { ProfileHeader, ProfileProgress } from "../../../../components/profile/ProfileOverview";
import ProfileLoading from "../../../../components/profile/ProfileLoading";
import { TenancyBadge } from "../../../../components/tenants/TenancyBadge";
import { AlertBanner } from "../../../../components/ui/alert-banner";
import { Badge } from "../../../../components/ui/badge";
import { Button, buttonVariants } from "../../../../components/ui/button";
import { Card } from "../../../../components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../../components/ui/dialog";
import { Input } from "../../../../components/ui/input";
import { Label } from "../../../../components/ui/label";
import { OtpVerificationDialog } from "../../../../components/ui/otp-verification-dialog";
import { formatDateInIndia } from "../../../../lib/date";
import { processImageForUpload, type UploadDocType } from "../../../../lib/image-upload";
import { normalizeIndianPhoneDigits } from "../../../../lib/phone";
import { PROPERTY_TYPE_LABELS } from "../../../../lib/property-types";

type TenantProfile = {
  full_name: string;
  email: string | null;
  phone: string | null;
  phone_verified: boolean;
  status: string | null;
  occupation_type: string | null;
  institution_name: string | null;
  govt_id_type: string | null;
  govt_id_last4: string | null;
  aadhar_last4: string | null;
  profile_completion_percentage: number;
  profile_completion_missing: string[];
  profile_completion_counts: { complete: number; total: number };
  hostel_name: string | null;
  hostel_address: string | null;
  hostel_city: string | null;
  hostel_state: string | null;
  hostel_pincode: string | null;
  property_type: string | null;
  room_number: string | null;
  join_date: string | null;
  move_out_date: string | null;
  first_activated_at: string | null;
} & Record<`${UploadDocType}_url` | `${UploadDocType}_path`, string | null>;

const OCCUPATIONS = [
  { value: "student", label: "Student" },
  { value: "working_professional", label: "Working professional" },
  { value: "business", label: "Business" },
  { value: "other", label: "Other" },
];

const GOVT_ID_OPTIONS = ["Aadhaar", "PAN", "Voter ID card", "Passport", "Driving license"];
const DOCUMENTS = ["govt_id_front", "govt_id_back", "alternate_id"] as const;
const REQUIRED_UPLOAD_LABELS = {
  profile_photo: "Add photo",
  govt_id_front: "Add ID front",
  govt_id_back: "Add ID back",
} as const;
const STATUS_NOTES: Record<string, string> = {
  pending: "Your property owner is reviewing your registration.",
  rejected: "Your registration was not approved. Contact your property owner for details.",
  moved_out: "Your stay at this property has ended.",
};

function getDraft(profile: TenantProfile) {
  return {
    fullName: profile.full_name,
    phone: normalizeIndianPhoneDigits(profile.phone ?? ""),
    occupationType: profile.occupation_type ?? "",
    institutionName: profile.institution_name ?? "",
    govtIdType: profile.govt_id_type ?? (profile.aadhar_last4 ? "Aadhaar" : ""),
    // Keep the saved number out of editable fields and never submit its mask.
    govtIdNumber: "",
    removeNumber: false,
  };
}

async function fetchProfile(signal?: AbortSignal) {
  const response = await fetch("/api/tenant/profile", { cache: "no-store", signal });
  const { tenant } = (await response.json()) as { tenant?: TenantProfile };
  if (!response.ok || !tenant) throw new Error("Could not load your profile.");
  return tenant;
}

function StayDetails({ profile }: { profile: TenantProfile }) {
  const address = [profile.hostel_address, profile.hostel_city, profile.hostel_state, profile.hostel_pincode]
    .filter(Boolean).join(", ");
  const propertyType = profile.property_type && PROPERTY_TYPE_LABELS[profile.property_type];
  const dates = [
    ["Joined", profile.join_date],
    ["First activated", profile.first_activated_at],
    ["Moved out", profile.move_out_date],
  ];

  return (
    <Card className="profile-panel resident-stay">
      <h3><Building2 /> Stay details</h3>
      <div className="resident-location">
        <MapPin aria-hidden="true" />
        <div>
          <h4>{profile.hostel_name || "No property assigned"}</h4>
          {address && <p>{address}</p>}
        </div>
      </div>
      <dl>
        {propertyType && <div><dt>Property type</dt><dd>{propertyType}</dd></div>}
        {dates.map(([label, date]) => date && (
          <div key={label}>
            <dt>{label}</dt>
            <dd><time dateTime={date}>{formatDateInIndia(date)}</time></dd>
          </div>
        ))}
      </dl>
      <div className="resident-stay-links">
        <Link href="/tenant/support-staff"><UsersRound /> Support staff <ChevronRight /></Link>
        <Link href="/tenant/terms"><FileText /> Terms <ChevronRight /></Link>
      </div>
    </Card>
  );
}

export default function TenantProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [draft, setDraft] = useState<ReturnType<typeof getDraft> | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<"save" | "send" | "verify" | UploadDocType | null>(null);
  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpRequest, setOtpRequest] = useState<{ phone: string; reqId?: string } | null>(null);
  const [preview, setPreview] = useState<UploadDocType | null>(null);
  const [photoRevision, setPhotoRevision] = useState(0);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchProfile(controller.signal)
      .then(setProfile)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  // Photos, documents and phone verification save immediately, independently of the form.
  // Re-read signed URLs and completion counts without discarding other edits.
  async function refreshProfile() {
    setFailed(false);
    try {
      const updated = await fetchProfile();
      setProfile(updated);
      return updated;
    } catch {
      setProfile(null);
      setFailed(true);
    }
  }

  if (failed) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p role="alert" className="text-sm">Could not load your profile. Please try again.</p>
        <Button variant="outline" onClick={refreshProfile}>Try again</Button>
      </Card>
    );
  }
  if (!profile) return <ProfileLoading />;

  const saved = getDraft(profile);
  const status = profile.status ?? "pending";
  const previewUrl = preview && profile[`${preview}_url`];
  const phone = draft?.phone ?? saved.phone;
  const validPhone = /^\d{10}$/.test(phone);
  const changedPhone = phone !== saved.phone;
  const verified = !changedPhone && profile.phone_verified;
  const last4 = profile.govt_id_last4 ?? profile.aadhar_last4;
  const idType = saved.govtIdType || "Government ID";
  const photoUrl = profile.profile_photo_url;
  const hasPhoto = Boolean(profile.profile_photo_path || photoUrl);
  const { complete, total } = profile.profile_completion_counts;
  const missing = profile.profile_completion_missing;
  const documentLabels: Record<UploadDocType, string> = {
    profile_photo: "Profile picture",
    govt_id_front: `${idType} · Front`,
    govt_id_back: `${idType} · Back`,
    alternate_id: "Alternate or institution ID",
  };
  const documentsLocked = status === "active";
  const requiredDocs: (keyof typeof REQUIRED_UPLOAD_LABELS)[] = documentsLocked
    ? ["profile_photo"]
    : ["profile_photo", "govt_id_front", "govt_id_back"];
  const missingDocs = requiredDocs.filter((type) => !profile[`${type}_path`] && !profile[`${type}_url`]);
  const missingIdImages = !profile.govt_id_front_path || !profile.govt_id_back_path;
  const hasDetailChanges = draft && (
    draft.fullName.trim() !== saved.fullName.trim() ||
    draft.occupationType !== saved.occupationType ||
    draft.institutionName.trim() !== saved.institutionName.trim() ||
    draft.govtIdType !== saved.govtIdType ||
    draft.govtIdNumber.trim() !== "" ||
    draft.removeNumber
  );

  async function sendOtp() {
    if (busy || !validPhone) return;
    setBusy("send");
    try {
      const response = await fetch("/api/tenant/phone-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json.error ?? "Could not send OTP.");
        return;
      }
      setOtpRequest({ phone, reqId: json.reqId });
      setOtpCode("");
      setOtpDialogOpen(true);
      toast.success(json.message ?? "OTP sent to your WhatsApp number.");
      if (json.devOtpHint) toast.success(`DEV OTP: ${json.devOtpHint}`);
    } catch {
      toast.error("Network error while sending OTP.");
    } finally {
      setBusy(null);
    }
  }

  async function verifyOtp() {
    if (busy || otpRequest?.phone !== phone || !/^\d{6}$/.test(otpCode)) return;
    setBusy("verify");
    try {
      const response = await fetch("/api/tenant/phone-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, otpCode, reqId: otpRequest.reqId }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json.error ?? "OTP verification failed.");
        return;
      }
      setOtpRequest(null);
      setOtpCode("");
      setOtpDialogOpen(false);
      const updated = await refreshProfile();
      if (!updated?.phone_verified || normalizeIndianPhoneDigits(updated.phone ?? "") !== phone) {
        toast.error("Could not confirm the saved number. Please check your profile.");
        return;
      }
      if (!hasDetailChanges) setDraft(null);
      toast.success("Phone number verified and saved.");
      router.refresh();
    } catch {
      toast.error("Network error while verifying OTP.");
    } finally {
      setBusy(null);
    }
  }

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy || !hasDetailChanges) return;
    if (draft.fullName.trim().length < 2 || draft.institutionName.trim().length < 2) {
      toast.error("Name and institution must each contain at least two characters.");
      return;
    }
    if (!validPhone || changedPhone || missingDocs.length) return;

    const idNumber = draft.govtIdNumber.replace(/\s+/g, "");
    const updateId = draft.govtIdType !== saved.govtIdType || Boolean(idNumber) || draft.removeNumber;
    setBusy("save");
    try {
      const response = await fetch("/api/tenant/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: draft.fullName.trim(),
          phone,
          occupationType: draft.occupationType,
          institutionName: draft.institutionName.trim(),
          ...(updateId && { govtIdType: draft.govtIdType, govtIdNumber: idNumber }),
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json.error ?? "Could not save changes.");
        return;
      }
      setDraft(null);
      toast.success("Profile updated.");
      await refreshProfile();
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function upload(type: UploadDocType, file: File) {
    if (busy || (documentsLocked && type !== "profile_photo")) return;
    setBusy(type);
    try {
      const data = new FormData();
      data.append("docType", type);
      data.append("file", await processImageForUpload(file, type));
      const response = await fetch("/api/tenant/profile/upload", { method: "POST", body: data });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json.error ?? "Upload failed.");
        return;
      }
      toast.success(`${documentLabels[type]} uploaded.`);
      await refreshProfile();
    } catch {
      toast.error("Could not upload the image. Check your connection and try another photo.");
    } finally {
      setBusy(null);
    }
  }

  function uploadControl(type: UploadDocType, label: string, camera = false) {
    const Icon = type === "profile_photo" ? Camera : Upload;
    return (
      <label
        className={camera ? "resident-camera" : buttonVariants({ variant: "outline", size: "sm", className: "cursor-pointer" })}
        aria-disabled={Boolean(busy)}
        title={label}
      >
        {busy === type ? <Loader2 className="animate-spin" /> : <Icon />}
        {!camera && (busy === type ? "Uploading…" : label)}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label={camera ? `${label} for ${saved.fullName}` : type === "profile_photo" ? label : `${label}: ${documentLabels[type]}`}
          disabled={Boolean(busy)}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(type, file);
            event.target.value = "";
          }}
        />
      </label>
    );
  }

  function editProfile() {
    setDraft(saved);
  }

  const verificationControl = verified ? (
    <span className="profile-verified"><CheckCircle2 /> Verified</span>
  ) : validPhone ? (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="text-primary"
      disabled={Boolean(busy)}
      onClick={() => otpRequest?.phone === phone ? setOtpDialogOpen(true) : void sendOtp()}
    >
      {busy === "send" ? "Sending…" : otpRequest?.phone === phone ? "Enter OTP" : "Verify WhatsApp"}
    </Button>
  ) : null;

  return (
    <div className="portal-profile">
      <ProfileHeader
        key={photoRevision}
        name={profile.full_name}
        photoUrl={photoUrl}
        badge={<TenancyBadge status={status} />}
        photoControl={uploadControl("profile_photo", hasPhoto ? "Change photo" : "Add photo", true)}
        onPreview={hasPhoto ? () => setPreview("profile_photo") : undefined}
        onEdit={editProfile}
        disabled={Boolean(busy)}
      >
        {profile.hostel_name && <span><Building2 />{profile.hostel_name}</span>}
        {profile.room_number && <span><DoorOpen />Room {profile.room_number}</span>}
      </ProfileHeader>

      {STATUS_NOTES[status] && (
        <AlertBanner variant={status === "rejected" ? "error" : "warning"} className="col-span-full mb-0 text-sm">
          {STATUS_NOTES[status]}
        </AlertBanner>
      )}

      <Card className="profile-panel profile-personal">
        <h3><UserRound /> Personal details</h3>
        <dl>
          <div>
            <dt><Mail /> Email address</dt>
            <dd>{profile.email || "Not added"}</dd>
          </div>
          <div>
            <dt><Phone /> Phone number</dt>
            <dd className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {saved.phone ? `+91 ${saved.phone}` : "Not added"}
              {!draft && verificationControl}
            </dd>
          </div>
          <div>
            <dt><BriefcaseBusiness /> Occupation</dt>
            <dd>{OCCUPATIONS.find((item) => item.value === profile.occupation_type)?.label || "Not added"}</dd>
          </div>
          <div>
            <dt><GraduationCap /> Institution</dt>
            <dd>{profile.institution_name || "Not added"}</dd>
          </div>
        </dl>
      </Card>

      <Card className="profile-panel profile-completion">
        <h3>Profile completion</h3>
        <ProfileProgress
          percent={profile.profile_completion_percentage}
          label="Profile completion"
          detail={missing.length ? `Missing: ${missing.join(", ")}.` : "Your contact details, occupation, photo and both sides of your ID are on file."}
        >
          <p className="font-semibold">{complete} of {total} complete</p>
          {!missing.length ? (
            <p className="profile-verified"><CheckCircle2 /> All details on file</p>
          ) : (
            <>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                {missing.length === 1 ? `Missing: ${missing[0]}` : `${missing.length} items still needed`}
              </p>
              {!hasPhoto ? (
                <div className="mt-2">{uploadControl("profile_photo", "Add photo")}</div>
              ) : missingDocs.length ? (
                <a href="#identity-documents" className="overview-link mt-1 text-sm font-medium text-primary">Add documents <ChevronRight /></a>
              ) : documentsLocked && missingIdImages ? (
                <p className="mt-1 text-xs text-muted-foreground">Ask your property owner about missing ID images.</p>
              ) : !profile.email && missing.length === 1 ? (
                <p className="mt-1 text-xs text-muted-foreground">Contact your property owner to add your email.</p>
              ) : (
                <button type="button" className="overview-link mt-1 text-sm font-medium text-primary" disabled={Boolean(busy)} onClick={editProfile}>
                  Update details <ChevronRight />
                </button>
              )}
            </>
          )}
        </ProfileProgress>
      </Card>

      <Card className="profile-panel resident-documents" id="identity-documents">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3><IdCard /> Identity documents</h3>
          {documentsLocked && <Badge variant="secondary" className="gap-1.5 font-medium"><LockKeyhole className="size-3" /> Images locked</Badge>}
        </div>
        <p className="resident-document-note">
          {documentsLocked ? "Contact your property owner to change uploaded documents." : "Upload both sides of your ID. Each image is saved immediately."}
        </p>
        <ul role="list">
          {DOCUMENTS.map((type) => {
            const stored = Boolean(profile[`${type}_path`] || profile[`${type}_url`]);
            const label = documentLabels[type];
            return (
              <li key={type}>
                <span className="resident-file" data-stored={stored} aria-hidden="true">
                  {type === "alternate_id" ? <FileText /> : <IdCard />}
                </span>
                <div className="min-w-0 flex-1">
                  <h4>{label}</h4>
                  {stored ? (
                    <p className="profile-verified"><CheckCircle2 /> Uploaded</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {type === "alternate_id" ? "Optional" : documentsLocked ? "Not uploaded" : "Required"}
                    </p>
                  )}
                </div>
                <div className="resident-file-actions">
                  {stored && (
                    <Button size="sm" variant="ghost" aria-label={`View ${label}`} onClick={() => setPreview(type)}>
                      <Eye /> View
                    </Button>
                  )}
                  {!documentsLocked && uploadControl(type, stored ? "Replace" : "Upload")}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="resident-id-number">
          <span>Government ID number</span>
          <strong>{last4 ? `•••• ${last4}` : "Not added"}</strong>
        </div>
      </Card>

      <StayDetails profile={profile} />

      <Dialog open={Boolean(draft)} onOpenChange={(open) => {
        if (!open && !busy && !otpDialogOpen) setDraft(null);
      }}>
        <DialogContent className="profile-editor max-w-2xl" onInteractOutside={(event) => {
          if (hasDetailChanges || changedPhone) event.preventDefault();
        }}>
          <DialogHeader>
            <DialogTitle>Edit profile</DialogTitle>
            <DialogDescription className="break-words">
              Email is read-only: {profile.email || "Not added"}
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <form onSubmit={saveDetails} className="grid min-w-0 gap-5">
              <fieldset disabled={Boolean(busy)} className="grid min-w-0 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-name">Full name</Label>
                  <Input id="profile-name" required minLength={2} maxLength={100}
                    autoComplete="name" value={draft.fullName}
                    onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-phone">Phone number (+91)</Label>
                  <Input id="profile-phone" type="tel" inputMode="numeric" autoComplete="tel-national"
                    required pattern="[0-9]{10}" placeholder="10-digit number" value={draft.phone}
                    aria-invalid={!validPhone}
                    onChange={(e) => {
                      const next = normalizeIndianPhoneDigits(e.target.value).slice(0, 10);
                      setDraft({ ...draft, phone: next });
                      setOtpRequest(null);
                      setOtpCode("");
                    }} />
                  {!validPhone && <p className="field-error">Enter a 10-digit mobile number.</p>}
                  {verificationControl}
                  {changedPhone && validPhone && (
                    <p className="text-xs text-muted-foreground">Verifying saves this number immediately.</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="occupation-type">Occupation</Label>
                  <select id="occupation-type" required value={draft.occupationType}
                    className="block h-11 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm"
                    onChange={(e) => setDraft({ ...draft, occupationType: e.target.value })}>
                    <option value="">Select occupation</option>
                    {OCCUPATIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="institution-name">Institution name</Label>
                  <Input id="institution-name" required minLength={2} maxLength={120}
                    placeholder="College, company or organisation" value={draft.institutionName}
                    onChange={(e) => setDraft({ ...draft, institutionName: e.target.value })} />
                </div>
                <h4 className="col-span-full border-t pt-4 text-sm font-semibold">Government ID</h4>
                <div className="space-y-1.5">
                  <Label htmlFor="govt-id-type">Government ID type</Label>
                  <select id="govt-id-type" required value={draft.govtIdType}
                    className="block h-11 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm"
                    onChange={(e) => setDraft({
                      ...draft, govtIdType: e.target.value, govtIdNumber: "", removeNumber: false,
                    })}>
                    <option value="">Select ID type</option>
                    {GOVT_ID_OPTIONS.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="govt-id-number">ID number (optional)</Label>
                  <Input id="govt-id-number" autoComplete="off" maxLength={80}
                    value={draft.govtIdNumber} disabled={draft.removeNumber}
                    placeholder={last4 && draft.govtIdType === saved.govtIdType && !draft.removeNumber
                      ? `•••• ${last4} (unchanged)` : `Enter ${draft.govtIdType || "ID"} number`}
                    onChange={(e) => setDraft({ ...draft, govtIdNumber: e.target.value })} />
                  {last4 && draft.govtIdType === saved.govtIdType && !draft.govtIdNumber && (
                    <label className="flex items-center gap-2 py-1 text-xs text-muted-foreground">
                      <input type="checkbox" checked={draft.removeNumber}
                        onChange={(e) => setDraft({ ...draft, removeNumber: e.target.checked })} />
                      Remove saved number
                    </label>
                  )}
                  {last4 && draft.govtIdType !== saved.govtIdType && (
                    <p className="text-xs text-muted-foreground">Changing ID type clears the previous number.</p>
                  )}
                </div>
              </fieldset>
              {missingDocs.length > 0 && (
                <div className="space-y-2 rounded-xl border bg-muted/40 p-3">
                  <p className="text-sm font-medium">Required before saving</p>
                  <p className="text-xs text-muted-foreground">These uploads are saved immediately.</p>
                  <div className="flex flex-wrap gap-2">
                    {missingDocs.map((type) => (
                      <div key={type}>{uploadControl(type, REQUIRED_UPLOAD_LABELS[type])}</div>
                    ))}
                  </div>
                </div>
              )}
              <DialogFooter className="dialog-actions">
                <Button type="button" variant="outline" disabled={Boolean(busy)} onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={Boolean(busy) || !hasDetailChanges || !validPhone || changedPhone || missingDocs.length > 0}>
                  {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />}
                  {busy === "save" ? "Saving…" : "Save changes"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(preview)} onOpenChange={(open) => {
        if (!open) {
          setPreview(null);
          setPreviewFailed(false);
        }
      }}>
        <DialogContent className="max-w-4xl">
          <DialogTitle className="pr-8 text-base">{preview ? documentLabels[preview] : "Image preview"}</DialogTitle>
          {preview && previewUrl && !previewFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt={documentLabels[preview]} onError={() => setPreviewFailed(true)}
              className="max-h-[75dvh] w-full rounded-lg bg-muted object-contain" />
          ) : preview ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm">This preview is unavailable or has expired.</p>
              <Button variant="outline" onClick={async () => {
                await refreshProfile();
                if (preview === "profile_photo") setPhotoRevision((revision) => revision + 1);
                setPreviewFailed(false);
              }}>Reload preview</Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
      <OtpVerificationDialog
        open={otpDialogOpen}
        onOpenChange={setOtpDialogOpen}
        phone={phone}
        otpCode={otpCode}
        onOtpChange={setOtpCode}
        onVerify={verifyOtp}
        onResend={sendOtp}
        sendingOtp={busy === "send"}
        verifyingOtp={busy === "verify"}
        otpSent={otpRequest?.phone === phone}
      />
    </div>
  );
}
