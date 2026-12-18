"use client";

import { Suspense, useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Eye, EyeOff, InfoIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Skeleton } from "../../../components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/card";
import { normalizeOwnerPlan, formatPlanLabel } from "../../../lib/subscriptions";
import { PrivacyPolicyLink } from "../../../components/legal/PrivacyPolicyLink";
import { EmailOtpVerificationDialog } from "../../../components/ui/email-otp-verification-dialog";
import { ValidationChecklist } from "../../../components/auth/ValidationChecklist";
import { VerifiedBadge } from "../../../components/ui/verified-badge";
import {
  PasswordStrength,
  type StrengthRule,
} from "../../../components/auth/PasswordStrength";

const registerSchema = z
  .object({
    fullName: z
      .string()
      .min(2, "Enter your full name (at least 2 characters).")
      .max(100)
      .refine((value) => !/\d/.test(value), {
        message: "Name should not contain numbers.",
      }),
    email: z.string().trim().email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Add at least one uppercase letter.")
      .regex(/[a-z]/, "Add at least one lowercase letter.")
      .regex(/[0-9]/, "Add at least one number."),
    confirmPassword: z.string(),
    consentGiven: z.boolean().refine((v) => v === true, {
      message: "You must agree to the Privacy Policy to continue.",
    }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type RegisterForm = z.infer<typeof registerSchema>;

const STRENGTH_RULES: StrengthRule[] = [
  { label: "At least 8 characters", test: (v) => v.length >= 8 },
  { label: "Uppercase letter (A–Z)", test: (v) => /[A-Z]/.test(v) },
  { label: "Lowercase letter (a–z)", test: (v) => /[a-z]/.test(v) },
  { label: "Number (0–9)", test: (v) => /[0-9]/.test(v) },
  { label: "Special character (!@#$…)", test: (v) => /[^A-Za-z0-9]/.test(v) },
];

const STRENGTH_LABELS = ["", "Weak", "Weak", "Fair", "Strong", "Very Strong"];
const STRENGTH_COLORS = [
  "",
  "bg-red-500",
  "bg-red-400",
  "bg-amber-400",
  "bg-emerald-400",
  "bg-blue-400",
];

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-border/70 bg-card/70 p-8 shadow-sm">
          <div className="space-y-6">
            <div className="space-y-4">
              <Skeleton className="h-5 w-40 rounded-full" />
              <Skeleton className="h-8 w-64 rounded-2xl" />
              <Skeleton className="h-4 w-full max-w-2xl rounded-full" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-12 rounded-2xl" />
              <Skeleton className="h-12 rounded-2xl" />
            </div>
            <div className="space-y-4">
              <Skeleton className="h-12 rounded-2xl" />
              <Skeleton className="h-12 rounded-2xl" />
              <Skeleton className="h-12 rounded-2xl" />
            </div>
            <Skeleton className="h-12 rounded-2xl" />
          </div>
        </div>
      }
    >
      <RegisterPageBody />
    </Suspense>
  );
}

function RegisterPageBody() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedPlan = normalizeOwnerPlan(searchParams.get("plan") ?? "free");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordValue, setPasswordValue] = useState("");
  const [submitErrorDetails, setSubmitErrorDetails] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    mode: "onChange",
    reValidateMode: "onChange",
  });

  const [emailVerified, setEmailVerified] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState("");
  const [emailOtpDialogOpen, setEmailOtpDialogOpen] = useState(false);
  const [sendingFormEmailOtp, setSendingFormEmailOtp] = useState(false);
  const [verifyingFormEmailOtp, setVerifyingFormEmailOtp] = useState(false);
  const [formEmailOtpSent, setFormEmailOtpSent] = useState(false);

  const allPasswordRulesMet = STRENGTH_RULES.every((rule) =>
    rule.test(passwordValue),
  );

  // Keep strength indicator in sync without re-rendering the whole form
  useEffect(() => {
    const subscription = watch((v) => setPasswordValue(v.password ?? ""));
    return () => subscription.unsubscribe();
  }, [watch]);

  // ── Email OTP verification (before submit) ────────────────────────────────

  async function handleSendEmailOtp() {
    const emailValue = watch("email") ?? "";
    if (!emailValue || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
      toast.error("Enter a valid email address before requesting OTP.");
      return;
    }

    setSendingFormEmailOtp(true);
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

      setFormEmailOtpSent(true);
      setEmailOtpCode("");
      setEmailOtpDialogOpen(true);
      toast.success(json.message ?? "OTP sent to your email.");
      if (json.devOtpHint) {
        toast.success(`DEV OTP: ${json.devOtpHint}`);
      }
    } catch {
      toast.error("Network error while sending email OTP.");
    } finally {
      setSendingFormEmailOtp(false);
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

    setVerifyingFormEmailOtp(true);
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
      setVerifyingFormEmailOtp(false);
    }
  }

  async function handleResendFormEmailOtp() {
    const emailValue = watch("email") ?? "";
    if (!emailValue || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
      toast.error("Enter a valid email address first.");
      return;
    }

    setSendingFormEmailOtp(true);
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

      setFormEmailOtpSent(true);
      setEmailOtpCode("");
      toast.success(json.message ?? "OTP resent to your email.");
    } catch {
      toast.error("Network error while resending email OTP.");
    } finally {
      setSendingFormEmailOtp(false);
    }
  }

  async function onSubmit(data: RegisterForm) {
    if (!emailVerified) {
      toast.error("Verify your email address before creating an account.");
      return;
    }

    setSubmitErrorDetails([]);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: data.fullName,
          email: data.email,
          password: data.password,
          consentGiven: data.consentGiven,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        const details: string[] = Array.isArray(json.details)
          ? json.details.map((item: unknown) => {
              if (typeof item === "string") return item;
              if (
                item &&
                typeof item === "object" &&
                "field" in item &&
                "message" in item
              ) {
                return `${String(item.field)}: ${String(item.message)}`;
              }
              return JSON.stringify(item);
            })
          : [];

        setSubmitErrorDetails(details);
        toast.error(json.error ?? details[0] ?? "Registration failed.");
        return;
      }

      toast.success("Account created successfully! Redirecting to onboarding...");
      router.push("/onboarding");
    } catch {
      toast.error("Network error. Please try again.");
    }
  }

  return (
    <Card className="w-full rounded-3xl border border-border bg-card shadow-2xl shadow-black/10 dark:shadow-black/30">
      <CardHeader className="space-y-4 pb-4 pt-4">
        <div className="text-center">
          <CardTitle className="text-2xl font-bold text-foreground">
            Create your account
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            Manage your property with NestDesk
          </CardDescription>
          <p className="mt-2 text-sm text-muted-foreground">
            Selected plan:{" "}
            <span className="font-semibold text-foreground">
              {formatPlanLabel(selectedPlan)}
            </span>
          </p>
        </div>
      </CardHeader>

      <CardContent className="px-6 pb-8">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Full name */}
          <div className="space-y-1.5">
            <Label htmlFor="fullName" className="text-foreground">
              Full name
            </Label>
            <Input
              id="fullName"
              type="text"
              placeholder="Property Owner Name"
              autoComplete="name"
              className="rounded-xl border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
              {...register("fullName")}
              aria-invalid={!!errors.fullName}
              aria-describedby={errors.fullName ? "fullName-error" : undefined}
            />
            {errors.fullName && (
              <p role="alert" id="fullName-error" className="field-error">{errors.fullName.message}</p>
            )}
          </div>

          {/* Email */}
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-foreground">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              disabled={emailVerified}
              className="rounded-xl border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-80"
              {...register("email")}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
            />
            {errors.email && (
              <p role="alert" id="email-error" className="field-error">{errors.email.message}</p>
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
                    disabled={sendingFormEmailOtp || !watch("email") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(watch("email") ?? "")}
                  >
                    <span className="inline-flex items-center gap-2 ">
                      <InfoIcon className="h-4 w-4 text-orange-500" />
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

          {/* Password + strength */}
          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-foreground">
              Password
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Min 8 chars, mixed case + number"
                autoComplete="new-password"
                className="rounded-xl border-border bg-background pr-10 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                {...register("password")}
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? "password-error" : undefined}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="absolute right-0.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.password ? (
              <p role="alert" id="password-error" className="field-error">{errors.password.message}</p>
            ) : (
              <PasswordStrength
                password={passwordValue}
                rules={STRENGTH_RULES}
                filledClassByScore={STRENGTH_COLORS}
                showStrengthLabel
                strengthLabels={STRENGTH_LABELS}
                validIconClassName="text-emerald-400"
                invalidIconClassName="text-muted-foreground/70"
                getStrengthLabelClassName={(passed) =>
                  passed <= 2
                    ? "text-destructive"
                    : passed === 3
                      ? "text-amber-400"
                      : passed === 4
                        ? "text-emerald-400"
                        : "text-blue-400"
                }
              />
            )}
          </div>

          {/* Confirm password */}
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword" className="text-foreground">
              Confirm password
            </Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirm ? "text" : "password"}
                placeholder="••••••••"
                autoComplete="new-password"
                className="rounded-xl border-border bg-background pr-10 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                {...register("confirmPassword")}
                aria-invalid={!!errors.confirmPassword}
                aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((p) => !p)}
                className="absolute right-0.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
                aria-label={showConfirm ? "Hide password" : "Show password"}
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p role="alert" id="confirmPassword-error" className="field-error">{errors.confirmPassword.message}</p>
            )}
          </div>

          {/* Consent */}
          <div className="flex items-start gap-3 rounded-xl border border-border bg-background/80 p-3">
            <input
              id="consentGiven"
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary"
              {...register("consentGiven")}
              aria-invalid={!!errors.consentGiven}
              aria-describedby={errors.consentGiven ? "consentGiven-error" : undefined}
            />
            <Label
              htmlFor="consentGiven"
              className="text-xs text-muted-foreground leading-relaxed cursor-pointer"
            >
              I agree to NestDesk&apos;s{" "}
              <PrivacyPolicyLink className="text-primary" /> and consent to my
              personal data being used for property management purposes by NestDesk.
            </Label>
          </div>
          {errors.consentGiven && (
            <p role="alert" id="consentGiven-error" className="field-error">{errors.consentGiven.message}</p>
          )}

          {/* Validation Checklist */}
          {!emailVerified && (
            <ValidationChecklist
              items={[
                {
                  id: "email",
                  label: "Verify your email address",
                  completed: emailVerified,
                },
              ]}
            />
          )}

          <Button
            type="submit"
            className="mt-2 w-full rounded-xl font-semibold shadow-soft"
            disabled={isSubmitting || !allPasswordRulesMet || !emailVerified}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating account...
              </>
            ) : (
              "Create account"
            )}
          </Button>

          {submitErrorDetails.length > 0 && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5">
              <p className="mb-1 text-xs font-semibold text-destructive">
                Registration details:
              </p>
              <ul className="space-y-1 text-xs text-destructive">
                {submitErrorDetails.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            </div>
          )}
        </form>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-primary underline underline-offset-2 hover:text-foreground"
          >
            Sign in
          </Link>
        </p>
      </CardContent>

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
        onResend={handleResendFormEmailOtp}
        sendingOtp={sendingFormEmailOtp}
        verifyingOtp={verifyingFormEmailOtp}
        otpSent={formEmailOtpSent}
      />
    </Card>
  );
}
