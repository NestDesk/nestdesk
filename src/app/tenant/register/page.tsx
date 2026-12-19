"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, CircleAlert, Loader2, MapPin } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AccountFrame } from "../../../components/auth/AccountFrame";
import { PasswordField, RegistrationPasswordRules, useEmailVerification } from "../../../components/auth/AccountFields";
import { TenantConsentLink } from "../../../components/legal/TenantConsentLink";
import { AlertBanner } from "../../../components/ui/alert-banner";
import { Button } from "../../../components/ui/button";
import { DocumentUploadCard } from "../../../components/ui/document-upload-card";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { OtpVerificationDialog } from "../../../components/ui/otp-verification-dialog";
import { VerifiedBadge } from "../../../components/ui/verified-badge";
import { isValidAadhaarNumber, normalizeAadhaarNumber } from "../../../lib/aadhaar";
import { processImageForUpload, type UploadDocType } from "../../../lib/image-upload";
import { normalizeIndianPhoneDigits } from "../../../lib/phone";
import { PROPERTY_TYPE_LABELS } from "../../../lib/property-types";
import "./register.css";

const OCCUPATIONS = {
  student: "Student",
  working_professional: "Working professional",
  business: "Business",
  other: "Other",
};
const GENDERS = { male: "Male", female: "Female", rather_not_say: "Rather not say" };
const ID_TYPES = ["Aadhaar", "PAN", "Voter ID card", "Passport", "Driving license"] as const;
const VERIFY_EMAIL_NOTICE = "Verify your email before creating your account.";
const STEPS = ["Details", "Identity", "Account"];

const tenantRegisterSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100)
    .refine((value) => !/\d/.test(value), "Full name cannot contain numbers."),
  phone: z.string().regex(/^\d{10}$/, "Enter a valid 10-digit phone number."),
  occupationType: z.enum(["student", "working_professional", "business", "other"]),
  institutionName: z.string().trim().min(2, "Enter your institution or company name.").max(120),
  gender: z.enum(["male", "female", "rather_not_say"]),
  govtIdType: z.enum(ID_TYPES, { message: "Select your government ID type." }),
  govtIdNumber: z.string().trim().max(80, "Government ID number is too long."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string()
    .min(8, "Password must be at least 8 characters.")
    .regex(/[A-Z]/, "Add at least one uppercase letter.")
    .regex(/[a-z]/, "Add at least one lowercase letter.")
    .regex(/[0-9]/, "Add at least one number."),
  confirmPassword: z.string(),
  consentGiven: z.boolean().refine(Boolean, "Please accept the tenant consent policy."),
}).refine(({ govtIdType, govtIdNumber }) => {
  if (govtIdType !== "Aadhaar" || !govtIdNumber) return true;
  const digits = govtIdNumber.replace(/[\s-]/g, "");
  return /^\d{12}$/.test(digits) && isValidAadhaarNumber(digits);
}, { path: ["govtIdNumber"], message: "Enter a valid 12-digit Aadhaar number." })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type TenantRegisterForm = z.infer<typeof tenantRegisterSchema>;
type Hostel = { id: string; name: string; property_type: string; address: string; city: string; state: string };
type DocumentType = Exclude<UploadDocType, "profile_photo">;
type Documents = Partial<Record<DocumentType, File>>;
const DOCUMENT_TYPES: DocumentType[] = ["govt_id_front", "govt_id_back", "alternate_id"];

function CheckingInvite() {
  return (
    <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-5 animate-spin text-primary" /> Checking your invitation…
    </div>
  );
}

export default function TenantRegisterPage() {
  return (
    <Suspense fallback={<AccountFrame mode="tenant"><CheckingInvite /></AccountFrame>}>
      <TenantInvite />
    </Suspense>
  );
}

function TenantInvite() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const hostelId = params.get("hostel") ?? "";
  return <InviteCheck key={`${token}:${hostelId}`} token={token} hostelId={hostelId} />;
}

function InviteCheck({ token, hostelId }: { token: string; hostelId: string }) {
  const [hostel, setHostel] = useState<Hostel | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const missingInvite = !token || !hostelId;

  useEffect(() => {
    if (missingInvite) return;
    const controller = new AbortController();
    async function check() {
      try {
        const response = await fetch(`/api/join/${encodeURIComponent(token)}`, {
          cache: "no-store", signal: controller.signal,
        });
        const data = await response.json() as { hostel?: Hostel; error?: string };
        if (controller.signal.aborted) return;
        if (response.ok && data.hostel?.id === hostelId) {
          setHostel(data.hostel);
        } else {
          setError(data.error ?? "This link doesn’t match the property. Ask the owner for a new invitation.");
        }
      } catch {
        if (!controller.signal.aborted) setError("Check your connection and try again.");
      }
    }
    void check();
    return () => controller.abort();
  }, [attempt, hostelId, missingInvite, token]);

  if (missingInvite || error) {
    return (
      <AccountFrame mode="tenant">
        <div className="account-form">
          <CircleAlert className="size-8 text-warning" />
          <div className="account-heading">
            <h1>We couldn’t verify your invitation</h1>
            <p role="alert">{error || "Scan the property QR code or reopen the invitation from your property owner."}</p>
          </div>
          {!missingInvite && (
            <Button variant="outline" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Try again</Button>
          )}
          <Button asChild className="account-submit"><Link href="/join">Enter property code</Link></Button>
          <p className="account-footer">Already have an account? <Link href="/login">Sign in</Link></p>
        </div>
      </AccountFrame>
    );
  }

  if (!hostel) return <AccountFrame mode="tenant"><CheckingInvite /></AccountFrame>;

  return (
    <AccountFrame mode="tenant" aside={
      <div className="tenant-invite-aside">
        <h2>Join <span>{hostel.name}</span></h2>
        <p>Have both sides of your ID ready. Your property owner will review your registration.</p>
      </div>
    }>
      <Registration hostel={hostel} token={token} />
    </AccountFrame>
  );
}

function DocumentField({ type, label, file, error, onChange }: {
  type: DocumentType;
  label: string;
  file?: File;
  error?: string;
  onChange: (file?: File) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : null;
    setPreview(url);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [file]);

  return (
    <DocumentUploadCard
      label={label}
      required={type !== "alternate_id"}
      value={file ?? null}
      preview={preview}
      error={error}
      onChange={(event) => {
        const image = event.target.files?.[0];
        event.target.value = "";
        if (image) onChange(image);
      }}
      onRemove={() => onChange()}
    />
  );
}

function Registration({ hostel, token }: { hostel: Hostel; token: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const progress = useRef<HTMLOListElement>(null);
  const [notice, setNotice] = useState("");
  const [verifiedPhone, setVerifiedPhone] = useState("");
  const [otpRequest, setOtpRequest] = useState<{ phone: string; reqId?: string } | null>(null);
  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [phoneBusy, setPhoneBusy] = useState<"send" | "verify" | null>(null);
  const [documents, setDocuments] = useState<Documents>({});
  const [documentErrors, setDocumentErrors] = useState<Partial<Record<DocumentType, string>>>({});
  const [preparing, setPreparing] = useState<DocumentType | null>(null);
  const [uploading, setUploading] = useState(false);
  const [redirectTo, setRedirectTo] = useState("");
  const [failedUploads, setFailedUploads] = useState<DocumentType[]>([]);

  const {
    control, register, handleSubmit, trigger, watch, setValue, clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<TenantRegisterForm>({
    resolver: zodResolver(tenantRegisterSchema),
    // Clearing an error on blur can move Continue out from under a tap.
    mode: "onChange",
    delayError: 350,
    defaultValues: {
      fullName: "", phone: "", occupationType: "student", gender: "rather_not_say",
      institutionName: "", govtIdNumber: "", email: "", password: "", confirmPassword: "", consentGiven: false,
    },
  });

  const phone = watch("phone");
  const phoneVerified = Boolean(phone) && verifiedPhone === phone;
  const emailVerification = useEmailVerification(watch("email"));
  const busy = Boolean(phoneBusy || emailVerification.busy || preparing || isSubmitting || uploading);
  const idType = watch("govtIdType");
  const documentLabels: Record<DocumentType, string> = {
    govt_id_front: `${idType || "ID"} front`,
    govt_id_back: `${idType || "ID"} back`,
    alternate_id: "Alternate ID (optional)",
  };

  function changeStep(next: number, message = "") {
    setNotice(message);
    setStep(next);
    requestAnimationFrame(() => {
      progress.current?.focus({ preventScroll: true });
      progress.current?.scrollIntoView({ block: "nearest" });
    });
  }

  async function sendOtp(retry = false) {
    if (busy || !/^\d{10}$/.test(phone)) return;
    setPhoneBusy("send");
    const reqId = retry && otpRequest?.phone === phone ? otpRequest.reqId : undefined;
    try {
      const response = await fetch(`/api/tenant/phone-otp/${reqId ? "retry" : "request"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reqId ? { reqId, retryChannel: "12" } : { phone }),
      });
      const result = await response.json();
      if (!response.ok || result.success === false) {
        toast.error(result.error ?? "Could not send OTP.");
        return;
      }
      setOtpRequest({ phone, reqId: result.reqId ?? reqId });
      setOtpCode("");
      setOtpDialogOpen(true);
      setNotice("");
      toast.success(result.devOtpHint ? `DEV OTP: ${result.devOtpHint}` : "Code sent to your WhatsApp number.");
    } catch {
      toast.error("Could not send the code. Check your connection and try again.");
    } finally {
      setPhoneBusy(null);
    }
  }

  async function verifyOtp() {
    if (busy || otpRequest?.phone !== phone || !/^\d{6}$/.test(otpCode)) return;
    setPhoneBusy("verify");
    try {
      const response = await fetch("/api/tenant/phone-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, otpCode, reqId: otpRequest.reqId }),
      });
      const result = await response.json();
      if (!response.ok || result.verified === false) {
        toast.error(result.error ?? "Phone verification failed.");
        return;
      }
      setVerifiedPhone(phone);
      setOtpRequest(null);
      setOtpDialogOpen(false);
      setOtpCode("");
      setNotice("");
      toast.success("Phone number verified.");
    } catch {
      toast.error("Could not verify the code. Check your connection and try again.");
    } finally {
      setPhoneBusy(null);
    }
  }

  async function selectDocument(type: DocumentType, file?: File) {
    if (busy) return;
    setDocumentErrors((prev) => ({ ...prev, [type]: undefined }));
    setDocuments((prev) => ({ ...prev, [type]: undefined }));
    if (!file) return;

    // Validate and prepare the image before creating the account, not after redirect.
    setPreparing(type);
    try {
      const image = await processImageForUpload(file, type);
      if (image.size > 2 * 1024 * 1024) throw new Error("Image too large");
      setDocuments((prev) => ({ ...prev, [type]: image }));
    } catch {
      setDocumentErrors((prev) => ({
        ...prev, [type]: "Couldn’t prepare this image. Choose a smaller JPG or PNG.",
      }));
    } finally {
      setPreparing(null);
    }
  }

  async function continueRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setNotice("");
    if (step === 0) {
      const valid = await trigger(["fullName", "phone", "occupationType", "gender", "institutionName"], { shouldFocus: true });
      if (!valid) return;
      if (!phoneVerified) {
        setNotice("Verify your WhatsApp number before continuing.");
        return;
      }
    } else {
      const valid = await trigger(["govtIdType", "govtIdNumber"], { shouldFocus: true });
      if (!documents.govt_id_front || !documents.govt_id_back) {
        setDocumentErrors((prev) => ({
          ...prev,
          govt_id_front: documents.govt_id_front ? undefined : prev.govt_id_front || "Add the front photo.",
          govt_id_back: documents.govt_id_back ? undefined : prev.govt_id_back || "Add the back photo.",
        }));
        return;
      }
      if (!valid) return;
    }
    changeStep(step + 1);
  }

  // After registration the session is live. Retry only missing uploads, never registration.
  async function uploadDocuments(types: DocumentType[], destination: string) {
    setUploading(true);
    const results = await Promise.allSettled(types.map(async (type) => {
      const body = new FormData();
      body.append("docType", type);
      body.append("file", documents[type]!);
      const response = await fetch("/api/tenant/profile/upload", { method: "POST", body });
      if (!response.ok) throw new Error("Upload failed");
    }));
    const failed = types.filter((_, index) => results[index].status === "rejected");
    setFailedUploads(failed);
    setUploading(false);
    if (!failed.length) {
      toast.success("Your tenant account is ready.");
      router.replace(destination);
    }
  }

  async function createAccount(data: TenantRegisterForm) {
    if (!phoneVerified || data.phone !== verifiedPhone) {
      changeStep(0, "Verify your WhatsApp number before continuing.");
      return;
    }
    if (!documents.govt_id_front || !documents.govt_id_back) {
      changeStep(1, "Add both sides of your ID to continue.");
      return;
    }
    if (!emailVerification.verified) {
      setNotice(VERIFY_EMAIL_NOTICE);
      return;
    }
    setNotice("");
    try {
      const response = await fetch("/api/tenant/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          hostelId: hostel.id,
          fullName: data.fullName,
          email: data.email,
          phone: data.phone,
          phoneVerified,
          password: data.password,
          occupationType: data.occupationType,
          institutionName: data.institutionName,
          gender: data.gender,
          govtIdType: data.govtIdType,
          govtIdNumber: data.govtIdNumber,
          aadharNumber: data.govtIdType === "Aadhaar" ? normalizeAadhaarNumber(data.govtIdNumber) : "",
          consentGiven: data.consentGiven,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.accountCreated) {
          const destination = result.redirectTo ?? "/login?redirectTo=/tenant/profile";
          setRedirectTo(destination);
          toast.message("Account created. Sign in to finish uploading your ID photos.");
          router.replace(destination);
          return;
        }
        const message = result.error ?? "Could not create your account. Please try again.";
        if (/verify your email/i.test(message)) {
          emailVerification.reset();
          setNotice(VERIFY_EMAIL_NOTICE);
        } else if (/mobile number|phone number/i.test(message)) changeStep(0, message);
        else if (/aadhaar|government id/i.test(message)) changeStep(1, message);
        else setNotice(message);
        return;
      }
      const destination = result.redirectTo ?? "/tenant/dashboard";
      setRedirectTo(destination);
      await uploadDocuments(DOCUMENT_TYPES.filter((type) => documents[type]), destination);
    } catch {
      setNotice("Couldn’t confirm registration. Check your connection or try signing in.");
    }
  }

  if (redirectTo) {
    return (
      <div className="account-form">
        <div className="account-heading">
          <h1>Account created</h1>
          {uploading || !failedUploads.length ? (
            <p role="status" className="flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" />
              {uploading ? "Uploading your ID photos…" : "Redirecting…"}
            </p>
          ) : (
            <p role="alert">We couldn’t upload: {failedUploads.map((type) => documentLabels[type]).join(", ")}.</p>
          )}
        </div>
        {!uploading && failedUploads.length > 0 && (
          <>
            <Button className="account-submit" onClick={() => uploadDocuments(failedUploads, redirectTo)}>Retry upload</Button>
            <Button variant="outline" onClick={() => router.replace("/tenant/profile")}>Finish in my profile</Button>
          </>
        )}
      </div>
    );
  }

  function validation(name: keyof TenantRegisterForm) {
    return { "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? `${name}-error` : undefined };
  }

  function fieldError(name: keyof TenantRegisterForm) {
    return errors[name] && <p className="field-error" role="alert" id={`${name}-error`}>{errors[name]?.message}</p>;
  }

  const address = [hostel.address, hostel.city, hostel.state].filter(Boolean).join(", ");

  return (
    <>
      <div className="account-heading">
        <h1>Create tenant account</h1>
        <div className="tenant-invite-property">
          <MapPin aria-hidden="true" />
          <div>
            <strong>{hostel.name}</strong>
            <span>{[PROPERTY_TYPE_LABELS[hostel.property_type] ?? hostel.property_type, address].filter(Boolean).join(" · ")}</span>
          </div>
        </div>
      </div>

      <form className="account-form tenant-signup" noValidate
        onSubmit={step < 2 ? continueRegistration : handleSubmit(createAccount, (issues) => {
          if (issues.fullName || issues.phone || issues.gender || issues.occupationType || issues.institutionName) changeStep(0);
          else if (issues.govtIdType || issues.govtIdNumber) changeStep(1);
        })}>
        <ol ref={progress} tabIndex={-1} aria-label={`Step ${step + 1} of 3: ${STEPS[step]}`} className="tenant-signup-steps">
          {STEPS.map((label, index) => (
            <li key={label} data-complete={index < step} aria-current={index === step ? "step" : undefined}>
              <span>{index < step ? <Check aria-label="Completed" /> : index + 1}</span>
              {label}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <>
            <div className="account-field">
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" autoComplete="name" maxLength={100} placeholder="As shown on your ID"
                {...register("fullName")} {...validation("fullName")} />
              {fieldError("fullName")}
            </div>
            <div className="account-field">
              <Label htmlFor="phone">WhatsApp number</Label>
              <div className="account-verify-row">
                <div className="relative min-w-0">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">+91</span>
                  <Controller name="phone" control={control} render={({ field }) => (
                    <Input {...field} id="phone" type="tel" inputMode="numeric" autoComplete="tel-national"
                      className="pl-12" readOnly={Boolean(phoneBusy)} placeholder="10-digit number"
                      {...validation("phone")}
                      onChange={(event) => {
                        field.onChange(normalizeIndianPhoneDigits(event.target.value));
                        setOtpRequest(null);
                        setOtpCode("");
                        setNotice("");
                      }} />
                  )} />
                </div>
                {phoneVerified ? <VerifiedBadge label="Verified" /> : (
                  <Button variant="outline" type="button" disabled={busy || !/^\d{10}$/.test(phone)}
                    onClick={() => otpRequest?.phone === phone ? setOtpDialogOpen(true) : void sendOtp()}>
                    {phoneBusy === "send" ? <Loader2 className="animate-spin" /> : null}
                    {otpRequest?.phone === phone ? "Enter code" : "Verify"}
                  </Button>
                )}
              </div>
              {fieldError("phone")}
            </div>
            <div className="tenant-signup-pair">
              <div className="account-field">
                <Label htmlFor="occupationType">Occupation</Label>
                <select id="occupationType" {...register("occupationType")} {...validation("occupationType")}>
                  {Object.entries(OCCUPATIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {fieldError("occupationType")}
              </div>
              <div className="account-field">
                <Label htmlFor="gender">Gender</Label>
                <select id="gender" {...register("gender")} {...validation("gender")}>
                  {Object.entries(GENDERS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {fieldError("gender")}
              </div>
            </div>
            <div className="account-field">
              <Label htmlFor="institutionName">Institution or company</Label>
              <Input id="institutionName" autoComplete="organization" maxLength={120} placeholder="College, company or organisation"
                {...register("institutionName")} {...validation("institutionName")} />
              {fieldError("institutionName")}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="account-field">
              <Label htmlFor="govtIdType">Government ID type</Label>
              <select id="govtIdType" {...validation("govtIdType")} {...register("govtIdType", {
                onChange: () => {
                  if (idType) setValue("govtIdNumber", "");
                  clearErrors("govtIdNumber");
                  setNotice("");
                },
              })}>
                <option value="">Select ID type</option>
                {ID_TYPES.map((type) => <option key={type}>{type}</option>)}
              </select>
              {fieldError("govtIdType")}
            </div>
            <div className="account-field">
              <Label htmlFor="govtIdNumber">
                {idType || "Government ID"} number <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input id="govtIdNumber" autoComplete="off" maxLength={80}
                inputMode={idType === "Aadhaar" ? "numeric" : "text"}
                placeholder={`Enter your ${idType || "ID"} number`}
                {...register("govtIdNumber", { onChange: () => setNotice("") })} {...validation("govtIdNumber")} />
              {fieldError("govtIdNumber")}
            </div>
            <fieldset className="tenant-signup-photos" disabled={busy}>
              <legend>Choose clear photos of both sides of your ID.</legend>
              <div className="grid grid-cols-2 gap-3">
                {DOCUMENT_TYPES.map((type) => (
                  <DocumentField key={type} type={type} label={documentLabels[type]} file={documents[type]}
                    error={documentErrors[type]} onChange={(file) => void selectDocument(type, file)} />
                ))}
              </div>
              {preparing && <p className="mt-2 text-xs text-muted-foreground" role="status">Preparing {documentLabels[preparing]}…</p>}
            </fieldset>
          </>
        )}

        {step === 2 && (
          <>
            <div className="account-field">
              <Label htmlFor="email">Email address</Label>
              <div className="account-verify-row">
                <Input id="email" type="email" autoComplete="email" readOnly={emailVerification.busy || isSubmitting}
                  placeholder="you@example.com" {...register("email", { onChange: () => setNotice("") })} {...validation("email")} />
                {emailVerification.control}
              </div>
              {fieldError("email")}
            </div>
            <div className="account-field">
              <Label htmlFor="password">Password</Label>
              <PasswordField id="password" autoComplete="new-password" placeholder="Create a password"
                {...register("password")} {...validation("password")} />
              <RegistrationPasswordRules password={watch("password")} />
              {fieldError("password")}
            </div>
            <div className="account-field">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <PasswordField id="confirmPassword" autoComplete="new-password" placeholder="Repeat your password"
                {...register("confirmPassword")} {...validation("confirmPassword")} />
              {fieldError("confirmPassword")}
            </div>
            <div className="account-field">
              <div className="account-consent">
                <input id="consentGiven" type="checkbox"
                  {...register("consentGiven")} {...validation("consentGiven")} />
                <div>
                  <label htmlFor="consentGiven">I agree to NestDesk’s </label>
                  <TenantConsentLink /> <label htmlFor="consentGiven">and consent to {hostel.name} and NestDesk using my personal data for rental management.</label>
                </div>
              </div>
              {fieldError("consentGiven")}
            </div>
          </>
        )}

        {notice && !(notice === VERIFY_EMAIL_NOTICE && emailVerification.verified) && <AlertBanner variant="error" className="mb-0">{notice}</AlertBanner>}
        <div className="mt-1 flex items-stretch gap-3">
          {step > 0 && (
            <Button type="button" variant="outline" className="h-auto" disabled={busy} onClick={() => changeStep(step - 1)}>
              <ArrowLeft aria-hidden="true" /> Back
            </Button>
          )}
          <Button type="submit" className="account-submit !mt-0 min-w-0 flex-1" disabled={busy}>
            {isSubmitting ? <><Loader2 className="animate-spin" /> Creating account…</> : step === 2
              ? "Create account" : <>Continue <ArrowRight aria-hidden="true" /></>}
          </Button>
        </div>
      </form>
      <p className="account-footer">
        Already have an account?{" "}
        <Link href={{ pathname: "/login", query: { token, hostel: hostel.id } }}>Sign in</Link>
      </p>
      <OtpVerificationDialog
        open={otpDialogOpen && otpRequest?.phone === phone}
        onOpenChange={(open) => { if (!phoneBusy) setOtpDialogOpen(open); }}
        phone={phone}
        otpCode={otpCode}
        onOtpChange={setOtpCode}
        onVerify={verifyOtp}
        onResend={() => sendOtp(true)}
        sendingOtp={phoneBusy === "send"}
        verifyingOtp={phoneBusy === "verify"}
        otpSent={otpRequest?.phone === phone}
      />
      {emailVerification.dialog}
    </>
  );
}
