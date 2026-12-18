"use client";

import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Eye, EyeOff, Home, InfoIcon, Loader2, XCircle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Navbar, NavbarLogo } from "../../../components/layout/Navbar";
import { ThemeToggle } from "../../../components/layout/ThemeToggle";
import { isValidAadhaarNumber, normalizeAadhaarNumber } from "../../../lib/aadhaar";
import { TenantConsentLink } from "../../../components/legal/TenantConsentLink";
import { OtpVerificationDialog } from "../../../components/ui/otp-verification-dialog";
import { EmailOtpVerificationDialog } from "../../../components/ui/email-otp-verification-dialog";
import { ValidationChecklist } from "../../../components/auth/ValidationChecklist";
import { PropertyBanner } from "../../../components/auth/PropertyBanner";
import { DocumentUploadCard } from "../../../components/ui/document-upload-card";
import { VerifiedBadge } from "../../../components/ui/verified-badge";
import { PROPERTY_TYPE_LABELS } from "../../../lib/property-types";
import { UploadDocType, processImageForUpload } from "../../../lib/image-upload";
import { PasswordStrength, type StrengthRule } from "../../../components/auth/PasswordStrength";

// ── Validation ────────────────────────────────────────────────────────────────

const tenantRegisterSchema = z
  .object({
    fullName: z
      .string()
      .min(2, "Enter your full name (at least 2 characters).")
      .refine((value) => !/\d/.test(value), {
        message: "Full name cannot contain numbers.",
      }),
    email: z.string().email("Enter a valid email address."),
    phone: z.string().regex(/^\d{10}$/, "Enter a valid 10-digit phone number."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Add at least one uppercase letter.")
      .regex(/[a-z]/, "Add at least one lowercase letter.")
      .regex(/[0-9]/, "Add at least one number."),
    occupationType: z.enum(["student", "working_professional", "business", "other"], {
      message: "Select your occupation type.",
    }),
    institutionName: z.string().min(2, "Enter your institution or company name.").max(120),
    gender: z.enum(["male", "female", "rather_not_say"], {
      message: "Select your gender option.",
    }),
    govtIdType: z
      .enum(["Aadhaar", "PAN", "Voter ID card", "Passport", "Driving license"], {
        message: "Select your government ID type.",
      })
      .optional(),
    govtIdNumber: z
      .string()
      .min(1, "Enter your government ID number.")
      .max(80, "Government ID number is too long.")
      .optional()
      .or(z.literal("")),
    aadharNumber: z
      .string()
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || (/^\d{12}$/.test(v) && isValidAadhaarNumber(v)), {
        message: "Enter a valid 12-digit Aadhaar number.",
      }),
    confirmPassword: z.string(),
    consentGiven: z.boolean().refine((v) => v === true, {
      message: "You must agree to the privacy policy to continue.",
    }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type TenantRegisterForm = z.infer<typeof tenantRegisterSchema>;

// ── Password strength ─────────────────────────────────────────────────────────

const STRENGTH_RULES: StrengthRule[] = [
  { label: "At least 8 characters", test: (v) => v.length >= 8 },
  { label: "Uppercase letter (A–Z)", test: (v) => /[A-Z]/.test(v) },
  { label: "Lowercase letter (a–z)", test: (v) => /[a-z]/.test(v) },
  { label: "Number (0–9)", test: (v) => /[0-9]/.test(v) },
];

const STRENGTH_COLORS = ["", "bg-red-500", "bg-red-400", "bg-amber-400", "bg-emerald-400"];

function normalizePhoneNumber(value: string) {
  return String(value ?? "")
    .replace(/\D/g, "")
    .slice(0, 10);
}

// ── Hostel info banner ────────────────────────────────────────────────────────

type HostelInfo = {
  id: string;
  name: string;
  property_type: string;
  address: string;
  city: string;
  state: string;
};

const OCCUPATION_LABELS: Record<string, string> = {
  student: "Student",
  working_professional: "Working Professional",
  business: "Business",
  other: "Other",
};

const GENDER_LABELS: Record<string, string> = {
  male: "Male",
  female: "Female",
  rather_not_say: "Rather not say",
};

const GOVT_ID_OPTIONS = ["Aadhaar", "PAN", "Voter ID card", "Passport", "Driving license"];

// ── Main page ─────────────────────────────────────────────────────────────────

export default function TenantRegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      }
    >
      <TenantRegisterPageContent />
    </Suspense>
  );
}

function TenantRegisterPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const token = searchParams.get("token") ?? "";
  const hostelId = searchParams.get("hostel") ?? "";

  const [hostel, setHostel] = useState<HostelInfo | null>(null);
  const [hostelError, setHostelError] = useState<string | null>(null);
  const [hostelLoading, setHostelLoading] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordValue, setPasswordValue] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [reqId, setReqId] = useState("");
  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);
  const [verifyingEmailOtp, setVerifyingEmailOtp] = useState(false);
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState("");
  const [emailOtpDialogOpen, setEmailOtpDialogOpen] = useState(false);
  const [govtIdFrontFile, setGovtIdFrontFile] = useState<File | null>(null);
  const [govtIdBackFile, setGovtIdBackFile] = useState<File | null>(null);
  const [alternateIdFile, setAlternateIdFile] = useState<File | null>(null);
  const [govtIdFrontPreview, setGovtIdFrontPreview] = useState<string | null>(null);
  const [govtIdBackPreview, setGovtIdBackPreview] = useState<string | null>(null);
  const [alternateIdPreview, setAlternateIdPreview] = useState<string | null>(null);
  const [idFrontError, setIdFrontError] = useState<string | null>(null);
  const [idBackError, setIdBackError] = useState<string | null>(null);

  useEffect(() => {
    if (!govtIdFrontFile) {
      setGovtIdFrontPreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(govtIdFrontFile);
    setGovtIdFrontPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [govtIdFrontFile]);

  useEffect(() => {
    if (!govtIdBackFile) {
      setGovtIdBackPreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(govtIdBackFile);
    setGovtIdBackPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [govtIdBackFile]);

  useEffect(() => {
    if (!alternateIdFile) {
      setAlternateIdPreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(alternateIdFile);
    setAlternateIdPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [alternateIdFile]);

  // Validate token + fetch hostel info
  useEffect(() => {
    if (!token || !hostelId) {
      setHostelError("Invalid invite link. Please scan the QR code or click your invite link again.");
      setHostelLoading(false);
      return;
    }

    fetch(`/api/join/${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((json: { hostel?: HostelInfo; error?: string }) => {
        if (json.hostel) {
          setHostel(json.hostel);
        } else {
          setHostelError(json.error ?? "Property not found.");
        }
      })
      .catch(() => setHostelError("Could not verify invite link. Check your connection."))
      .finally(() => setHostelLoading(false));
  }, [token, hostelId]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<TenantRegisterForm>({
    resolver: zodResolver(tenantRegisterSchema),
    defaultValues: {
      consentGiven: false,
      occupationType: "student",
      gender: "male",
    },
  });

  const selectedGovtIdType = watch("govtIdType") || "";
  const govtIdNumberLabel = selectedGovtIdType ? `${selectedGovtIdType} number` : "Government ID number";
  const govtIdNumberPlaceholder = selectedGovtIdType
    ? `Enter your ${selectedGovtIdType} number`
    : "Enter your ID number";
  const govtFrontLabel = selectedGovtIdType ? `${selectedGovtIdType} front photo` : "ID front photo";
  const govtBackLabel = selectedGovtIdType ? `${selectedGovtIdType} back photo` : "ID back photo";
  const alternateGovtLabel = selectedGovtIdType
    ? `Alternate ${selectedGovtIdType} photo`
    : "Alternate ID photo";

  useEffect(() => {
    const sub = watch((v) => setPasswordValue(v.password ?? ""));
    return () => sub.unsubscribe();
  }, [watch]);

  async function handleSendOtp() {
    const phoneValue = normalizePhoneNumber(watch("phone") ?? "");
    if (!/^\d{10}$/.test(phoneValue)) {
      toast.error("Enter a valid 10-digit phone number before requesting OTP.");
      return;
    }

    setSendingOtp(true);
    try {
      const response = await fetch("/api/tenant/phone-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneValue }),
      });
      const json = await response.json();

      if (!response.ok) {
        toast.error(json.error ?? "Could not send OTP.");
        return;
      }

      setOtpSent(true);
      if (json.reqId) setReqId(json.reqId);
      setOtpCode("");
      setPhoneVerified(false);
      setOtpDialogOpen(true);
      toast.success(json.message ?? "OTP sent to your WhatsApp number.");
      if (json.devOtpHint) {
        toast.success(`DEV OTP: ${json.devOtpHint}`);
      }
    } catch {
      toast.error("Network error while sending OTP.");
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleRetryOtp() {
    if (!reqId) {
      return handleSendOtp();
    }
    setSendingOtp(true);
    try {
      const response = await fetch("/api/tenant/phone-otp/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reqId, retryChannel: "12" }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json.error ?? "Could not retry OTP.");
        return;
      }
      toast.success("OTP resent via WhatsApp successfully.");
    } catch {
      toast.error("Network error while retrying OTP.");
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleVerifyOtp() {
    const phoneValue = normalizePhoneNumber(watch("phone") ?? "");
    if (!/^\d{10}$/.test(phoneValue)) {
      toast.error("Enter a valid 10-digit phone number first.");
      return;
    }
    if (!/^\d{6}$/.test(otpCode)) {
      toast.error("Enter the 6-digit OTP code.");
      return;
    }

    setVerifyingOtp(true);
    try {
      const response = await fetch("/api/tenant/phone-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneValue, otpCode, reqId }),
      });
      const json = await response.json();

      if (!response.ok) {
        toast.error(json.error ?? "OTP verification failed.");
        return;
      }

      setPhoneVerified(true);
      setOtpCode("");
      setOtpDialogOpen(false);
      toast.success("Phone number verified successfully.");
    } catch {
      toast.error("Network error while verifying OTP.");
    } finally {
      setVerifyingOtp(false);
    }
  }

  // ── Email OTP verification (before submit) ────────────────────────────────

  async function handleSendEmailOtp() {
    const emailValue = watch("email") ?? "";
    if (!emailValue || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
      toast.error("Enter a valid email address before requesting OTP.");
      return;
    }

    setSendingEmailOtp(true);
    try {
      const response = await fetch("/api/auth/email-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailValue }),
      });
      const json = await response.json();

      if (!response.ok) {
        toast.error(json.error ?? "Could not send email OTP.");
        return;
      }

      setEmailOtpSent(true);
      setEmailOtpCode("");
      setEmailOtpDialogOpen(true);
      toast.success(json.message ?? "OTP sent to your email.");
      if (json.devOtpHint) {
        toast.success(`DEV OTP: ${json.devOtpHint}`);
      }
    } catch {
      toast.error("Network error while sending email OTP.");
    } finally {
      setSendingEmailOtp(false);
    }
  }

  async function handleVerifyEmailOtp() {
    const emailValue = watch("email") ?? "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
      toast.error("Enter a valid email address first.");
      return;
    }

    // Validate email OTP code - must be exactly 6 digits
    const cleanedEmailOtpCode = (emailOtpCode ?? "").trim().replace(/\D/g, "");
    if (cleanedEmailOtpCode.length !== 6) {
      toast.error("Enter the 6-digit email OTP code (received in your email).");
      return;
    }

    setVerifyingEmailOtp(true);
    try {
      const response = await fetch("/api/auth/email-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailValue,
          otpCode: cleanedEmailOtpCode,
        }),
      });
      const json = await response.json();

      if (!response.ok) {
        toast.error(json.error ?? "Email OTP verification failed.");
        return;
      }

      setEmailVerified(true);
      setEmailOtpCode("");
      setEmailOtpDialogOpen(false);
      toast.success("Email verified successfully.");
    } catch {
      toast.error("Network error while verifying email OTP.");
    } finally {
      setVerifyingEmailOtp(false);
    }
  }

  async function handleResendEmailOtp() {
    const emailValue = watch("email") ?? "";
    if (!emailValue || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
      toast.error("Enter a valid email address first.");
      return;
    }

    setSendingEmailOtp(true);
    try {
      const response = await fetch("/api/auth/email-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailValue }),
      });
      const json = await response.json();

      if (!response.ok) {
        toast.error(json.error ?? "Could not resend email OTP.");
        return;
      }

      setEmailOtpSent(true);
      setEmailOtpCode("");
      toast.success(json.message ?? "OTP resent to your email.");
    } catch {
      toast.error("Network error while resending email OTP.");
    } finally {
      setSendingEmailOtp(false);
    }
  }

  const [registeringTenant, setRegisteringTenant] = useState(false);

  async function uploadSignupDocument(docType: Exclude<UploadDocType, "profile_photo">, file: File) {
    const processed = await processImageForUpload(file, docType);
    const formData = new FormData();
    formData.append("docType", docType);
    formData.append("file", processed);

    const response = await fetch("/api/tenant/profile/upload", {
      method: "POST",
      body: formData,
    });
    const json = await response.json();

    if (!response.ok) {
      throw new Error(json.error ?? "Could not upload document.");
    }
  }

  async function onSubmit(data: TenantRegisterForm) {
    if (!phoneVerified) {
      toast.error("Verify your phone number before creating the tenant account.");
      return;
    }

    if (!emailVerified) {
      toast.error("Verify your email address before creating the tenant account.");
      return;
    }

    let hasError = false;

    if (!govtIdFrontFile) {
      setIdFrontError("ID front photo is required.");
      hasError = true;
    } else {
      setIdFrontError(null);
    }

    if (!govtIdBackFile) {
      setIdBackError("ID back photo is required.");
      hasError = true;
    } else {
      setIdBackError(null);
    }

    if (hasError) {
      toast.error("Please upload your ID front and back photos to continue.");
      return;
    }

    setRegisteringTenant(true);
    try {
      const response = await fetch("/api/tenant/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          hostelId,
          fullName: data.fullName,
          email: data.email,
          phone: data.phone,
          phoneVerified,
          password: data.password,
          occupationType: data.occupationType,
          institutionName: data.institutionName,
          gender: data.gender,
          govtIdType: data.govtIdType || (data.aadharNumber ? "Aadhaar" : ""),
          govtIdNumber: data.govtIdNumber || data.aadharNumber || "",
          aadharNumber: data.aadharNumber ? normalizeAadhaarNumber(data.aadharNumber) : "",
          consentGiven: data.consentGiven,
        }),
      });
      const json = await response.json();

      if (!response.ok) {
        toast.error(json.error ?? "Failed to create tenant account.");
        return;
      }

      // Upload documents in background (don't wait for completion)
      // This keeps the redirect instant while uploads continue in parallel
      const documentUploads = [
        uploadSignupDocument("govt_id_front", govtIdFrontFile!),
        uploadSignupDocument("govt_id_back", govtIdBackFile!),
      ];

      if (alternateIdFile) {
        documentUploads.push(uploadSignupDocument("alternate_id", alternateIdFile));
      }

      Promise.all(documentUploads).catch((err) => {
        // Log silently; the account was already created successfully
        console.error("Background document upload failed:", err);
      });

      toast.success(json.message ?? "Account created successfully. Uploading documents…");
      router.replace(json.redirectTo ?? "/tenant/dashboard");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Your account was created but one of the document uploads failed.",
      );
    } finally {
      setRegisteringTenant(false);
    }
  }

  // ── Loading state ──────────────────────────────────────────────────────────
  if (hostelLoading) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background text-foreground px-4">
        <div className="absolute right-4 top-4">
          <ThemeToggle />
        </div>
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="mt-3 text-sm text-muted-foreground">Verifying invite…</p>
      </div>
    );
  }

  // ── Error state ────────────────────────────────────────────────────────────
  if (hostelError || !hostel) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background text-foreground px-4">
        <div className="absolute right-4 top-4">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-sm space-y-4 text-center">
          <div className="flex size-11 mx-auto items-center justify-center rounded-2xl bg-destructive/20 text-destructive">
            <XCircle className="size-5" />
          </div>
          <h2 className="text-xl font-bold text-foreground">Invalid Invite Link</h2>
          <p className="text-sm text-muted-foreground">{hostelError}</p>
          <Button asChild variant="outline" className="rounded-xl">
            <Link href="/join">Try entering your property code</Link>
          </Button>
        </div>
      </div>
    );
  }

  // ── Register form ──────────────────────────────────────────────────────────
  return (
    <div className="join-layout relative flex min-h-dvh flex-col text-foreground">
      <Navbar
        left={<NavbarLogo />}
        right={
          <>
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm" className="hidden rounded-xl sm:inline-flex">
              <Link href="/login">Sign in</Link>
            </Button>
          </>
        }
      />

      <div className="registration-shell">
        <Card className="registration-card">
          <CardHeader className="space-y-4 pb-4 pt-8">
            <div className="flex justify-center">
              <div className="flex size-11 items-center justify-center rounded-xl bg-primary shadow-soft">
                <Home className="size-5 text-primary-foreground" />
              </div>
            </div>
            <div className="text-center">
              <CardTitle className="text-2xl font-bold text-foreground">Create Tenant Account</CardTitle>
              <CardDescription className="text-muted-foreground">
                Register to live at this property
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="px-6 pb-8">
            <form onSubmit={handleSubmit(onSubmit)} className="registration-form">
              {/* Property banner */}
              <PropertyBanner hostel={hostel} />

              <fieldset>
                <legend>Personal details</legend>
                {/* Full name */}
                <div className="space-y-1.5">
                  <Label htmlFor="fullName" className="text-foreground/80">
                    Full name
                  </Label>
                  <Input
                    id="fullName"
                    aria-invalid={!!errors.fullName}
                    aria-describedby={errors.fullName ? "fullName-error" : undefined}
                    type="text"
                    placeholder="Your full name"
                    autoComplete="name"
                    className="rounded-xl border-border bg-popover/80 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                    {...register("fullName")}
                  />
                  {errors.fullName && (
                    <p className="field-error" role="alert" id="fullName-error">
                      {errors.fullName.message}
                    </p>
                  )}
                </div>

                {/* Phone */}
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-foreground/80">
                    Phone number
                  </Label>
                  <div className="flex overflow-hidden rounded-xl border border-border bg-popover/80 text-foreground focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary">
                    <span className="flex items-center px-3 text-sm text-muted-foreground">+91</span>
                    <Input
                      id="phone"
                      aria-invalid={!!errors.phone}
                      aria-describedby={errors.phone ? "phone-error" : undefined}
                      type="tel"
                      inputMode="numeric"
                      placeholder="1234567890"
                      autoComplete="tel-national"
                      maxLength={10}
                      disabled={phoneVerified}
                      className="min-w-0 flex-1 rounded-none border-none bg-transparent px-2 text-foreground placeholder:text-muted-foreground focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-80"
                      {...register("phone", {
                        onChange: (event) => {
                          const value = normalizePhoneNumber(event.target.value);
                          event.target.value = value;
                          setValue("phone", value, { shouldValidate: true });
                        },
                      })}
                    />
                  </div>
                  {errors.phone && (
                    <p className="field-error" role="alert" id="phone-error">
                      {errors.phone.message}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {phoneVerified ? (
                      <VerifiedBadge label="Phone verified" />
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleSendOtp}
                          disabled={
                            sendingOtp ||
                            !watch("phone") ||
                            !/^\d{10}$/.test(normalizePhoneNumber(watch("phone") ?? ""))
                          }
                        >
                          <span className="inline-flex items-center gap-2">
                            <InfoIcon color="orange" />
                            Verify phone number
                          </span>
                        </Button>
                        <span className="text-xs text-muted-foreground">
                          Use the OTP dialog to send and verify your code.
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Occupation */}
                <div className="space-y-1.5">
                  <Label htmlFor="occupationType" className="text-foreground/80">
                    Occupation type
                  </Label>
                  <select
                    id="occupationType"
                    aria-invalid={!!errors.occupationType}
                    aria-describedby={errors.occupationType ? "occupationType-error" : undefined}
                    className="block h-10 w-full rounded-xl border border-border bg-popover/80 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                    {...register("occupationType")}
                  >
                    {Object.entries(OCCUPATION_LABELS).map(([value, label]) => (
                      <option key={value} value={value} className="text-black">
                        {label}
                      </option>
                    ))}
                  </select>
                  {errors.occupationType && (
                    <p className="field-error" role="alert" id="occupationType-error">
                      {errors.occupationType.message}
                    </p>
                  )}
                </div>

                {/* Institution */}
                <div className="space-y-1.5">
                  <Label htmlFor="institutionName" className="text-foreground/80">
                    Institution name
                  </Label>
                  <Input
                    id="institutionName"
                    aria-invalid={!!errors.institutionName}
                    aria-describedby={errors.institutionName ? "institutionName-error" : undefined}
                    type="text"
                    placeholder="College / company / organization"
                    className="rounded-xl border-border bg-popover/80 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                    {...register("institutionName")}
                  />
                  {errors.institutionName && (
                    <p className="field-error" role="alert" id="institutionName-error">
                      {errors.institutionName.message}
                    </p>
                  )}
                </div>

                {/* Gender */}
                <div className="space-y-1.5">
                  <Label htmlFor="gender" className="text-foreground/80">
                    Gender
                  </Label>
                  <select
                    id="gender"
                    aria-invalid={!!errors.gender}
                    aria-describedby={errors.gender ? "gender-error" : undefined}
                    className="h-10 w-full rounded-xl border border-border bg-popover/80 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                    {...register("gender")}
                  >
                    {Object.entries(GENDER_LABELS).map(([value, label]) => (
                      <option key={value} value={value} className="text-black">
                        {label}
                      </option>
                    ))}
                  </select>
                  {errors.gender && (
                    <p className="field-error" role="alert" id="gender-error">
                      {errors.gender.message}
                    </p>
                  )}
                </div>
              </fieldset>
              <fieldset>
                <legend>Government ID</legend>
                {/* Government ID */}
                <div className="space-y-1.5">
                  <Label htmlFor="govtIdType" className="text-foreground/80">
                    Government ID type{" "}
                  </Label>
                  <select
                    id="govtIdType"
                    aria-invalid={!!errors.govtIdType}
                    aria-describedby={errors.govtIdType ? "govtIdType-error" : undefined}
                    className="h-10 w-full rounded-xl border border-border bg-popover/80 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                    {...register("govtIdType")}
                  >
                    <option value="">Select ID type</option>
                    {GOVT_ID_OPTIONS.map((option) => (
                      <option key={option} value={option} className="text-black">
                        {option}
                      </option>
                    ))}
                  </select>
                  {errors.govtIdType && (
                    <p className="field-error" role="alert" id="govtIdType-error">
                      {errors.govtIdType.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="govtIdNumber" className="text-foreground/80">
                    {govtIdNumberLabel}{" "}
                    <span className="text-muted-foreground font-normal">(optional)</span>
                  </Label>
                  <Input
                    id="govtIdNumber"
                    aria-invalid={!!errors.govtIdNumber}
                    aria-describedby={errors.govtIdNumber ? "govtIdNumber-error" : undefined}
                    type="text"
                    placeholder={govtIdNumberPlaceholder}
                    className="rounded-xl border-border bg-popover/80 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                    {...register("govtIdNumber", {
                      onChange: (e) => {
                        const value = e.target.value;
                        setValue("govtIdNumber", value, { shouldValidate: true });
                        if (watch("govtIdType") === "Aadhaar") {
                          setValue("aadharNumber", normalizeAadhaarNumber(value), {
                            shouldValidate: true,
                          });
                        }
                      },
                    })}
                  />
                  {errors.govtIdNumber && (
                    <p className="field-error" role="alert" id="govtIdNumber-error">
                      {errors.govtIdNumber.message}
                    </p>
                  )}
                </div>

                <div className="space-y-3 rounded-xl border border-border bg-popover/80 p-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">Upload ID documents</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Front and back photos are required
                    </p>
                  </div>
                  <DocumentUploadCard
                    label={govtFrontLabel}
                    required
                    value={govtIdFrontFile}
                    preview={govtIdFrontPreview}
                    error={idFrontError}
                    onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                      setGovtIdFrontFile(event.target.files?.[0] ?? null);
                      setIdFrontError(null);
                    }}
                    onRemove={() => {
                      setGovtIdFrontFile(null);
                      setGovtIdFrontPreview(null);
                      setIdFrontError(null);
                    }}
                  />
                  <DocumentUploadCard
                    label={govtBackLabel}
                    required
                    value={govtIdBackFile}
                    preview={govtIdBackPreview}
                    error={idBackError}
                    onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                      setGovtIdBackFile(event.target.files?.[0] ?? null);
                      setIdBackError(null);
                    }}
                    onRemove={() => {
                      setGovtIdBackFile(null);
                      setGovtIdBackPreview(null);
                      setIdBackError(null);
                    }}
                  />
                  <DocumentUploadCard
                    label={alternateGovtLabel}
                    value={alternateIdFile}
                    preview={alternateIdPreview}
                    onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                      setAlternateIdFile(event.target.files?.[0] ?? null);
                    }}
                    onRemove={() => {
                      setAlternateIdFile(null);
                      setAlternateIdPreview(null);
                    }}
                  />
                </div>
              </fieldset>
              <fieldset>
                <legend>Account access</legend>
                {/* Email */}
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-foreground/80">
                    Email
                  </Label>
                  <Input
                    id="email"
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "email-error" : undefined}
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    disabled={emailVerified}
                    className="rounded-xl border-border bg-popover/80 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-80"
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="field-error" role="alert" id="email-error">
                      {errors.email.message}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {emailVerified ? (
                      <VerifiedBadge label="Email verified" />
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleSendEmailOtp}
                          disabled={
                            sendingEmailOtp ||
                            !watch("email") ||
                            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(watch("email") ?? "")
                          }
                        >
                          <span className="inline-flex items-center gap-2">
                            <InfoIcon color="orange" />
                            Verify email
                          </span>
                        </Button>
                        <span className="text-xs text-muted-foreground">
                          Use the OTP dialog to send and verify your code.
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-foreground/80">
                    Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      aria-invalid={!!errors.password}
                      aria-describedby={errors.password ? "password-error" : undefined}
                      type={showPassword ? "text" : "password"}
                      placeholder="Min 8 chars, mixed case + number"
                      autoComplete="new-password"
                      className="rounded-xl border-border bg-popover/80 pr-10 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                      {...register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-0.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password ? (
                    <p className="field-error" role="alert" id="password-error">
                      {errors.password.message}
                    </p>
                  ) : (
                    <PasswordStrength
                      password={passwordValue}
                      rules={STRENGTH_RULES}
                      filledClassByScore={STRENGTH_COLORS}
                      emptyClassName="bg-muted-foreground/20"
                      validIconClassName="text-emerald-400"
                      invalidIconClassName="text-muted-foreground/40"
                    />
                  )}
                </div>

                {/* Confirm password */}
                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword" className="text-foreground/80">
                    Confirm password
                  </Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      aria-invalid={!!errors.confirmPassword}
                      aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined}
                      type={showConfirm ? "text" : "password"}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      className="rounded-xl border-border bg-popover/80 pr-10 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                      {...register("confirmPassword")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((p) => !p)}
                      className="absolute right-0.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
                      aria-label={showConfirm ? "Hide" : "Show"}
                    >
                      {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="field-error" role="alert" id="confirmPassword-error">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </fieldset>
              {/* Consent */}
              <div className="flex items-start gap-3 rounded-xl border border-border bg-popover/80 p-3">
                <input
                  id="consentGiven"
                  aria-invalid={!!errors.consentGiven}
                  aria-describedby={errors.consentGiven ? "consentGiven-error" : undefined}
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary"
                  {...register("consentGiven")}
                />
                <Label
                  htmlFor="consentGiven"
                  className="text-xs text-muted-foreground leading-relaxed cursor-pointer"
                >
                  I agree to NestDesk&apos;s <TenantConsentLink className="text-foreground/80" /> and
                  consent to my personal data being used for rental management purposes by {hostel.name}{" "}
                  and NestDesk.
                </Label>
              </div>
              {errors.consentGiven && (
                <p className="field-error" role="alert" id="consentGiven-error">
                  {errors.consentGiven.message}
                </p>
              )}

              {/* Validation Checklist */}
              {(!phoneVerified || !emailVerified || !govtIdFrontFile || !govtIdBackFile) && (
                <ValidationChecklist
                  items={[
                    {
                      id: "phone",
                      label: "Verify your phone number",
                      completed: phoneVerified,
                    },
                    {
                      id: "email",
                      label: "Verify your email address",
                      completed: emailVerified,
                    },
                    {
                      id: "idFront",
                      label: "Upload ID front photo",
                      completed: !!govtIdFrontFile,
                    },
                    {
                      id: "idBack",
                      label: "Upload ID back photo",
                      completed: !!govtIdBackFile,
                    },
                  ]}
                />
              )}

              {/* Submit */}
              <Button
                type="submit"
                disabled={
                  isSubmitting ||
                  registeringTenant ||
                  !phoneVerified ||
                  !emailVerified ||
                  !govtIdFrontFile ||
                  !govtIdBackFile
                }
                className="w-full rounded-xl font-semibold shadow-soft"
              >
                {isSubmitting || registeringTenant ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating account…
                  </>
                ) : (
                  "Create Tenant Account"
                )}
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                Already have an account?{" "}
                <Link
                  href={`/login?token=${token}&hostel=${hostelId}`}
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  Sign in
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>

      <OtpVerificationDialog
        open={otpDialogOpen}
        onOpenChange={(open) => {
          setOtpDialogOpen(open);
          if (!open) {
            setOtpCode("");
          }
        }}
        phone={normalizePhoneNumber(watch("phone") ?? "")}
        otpCode={otpCode}
        onOtpChange={setOtpCode}
        onVerify={handleVerifyOtp}
        onResend={handleRetryOtp}
        sendingOtp={sendingOtp}
        verifyingOtp={verifyingOtp}
        otpSent={otpSent}
      />

      <EmailOtpVerificationDialog
        open={emailOtpDialogOpen}
        onOpenChange={(open) => {
          setEmailOtpDialogOpen(open);
          if (!open) {
            setEmailOtpCode("");
          }
        }}
        email={watch("email") ?? ""}
        otpCode={emailOtpCode}
        onOtpChange={setEmailOtpCode}
        onVerify={handleVerifyEmailOtp}
        onResend={handleResendEmailOtp}
        sendingOtp={sendingEmailOtp}
        verifyingOtp={verifyingEmailOtp}
        otpSent={emailOtpSent}
      />
    </div>
  );
}
