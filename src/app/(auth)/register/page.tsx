"use client";

import { Suspense, useState } from "react";
import { track } from "@vercel/analytics";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Gift, Loader2, Mail, UserRound } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AccountLoading } from "../../../components/auth/AccountFrame";
import { PasswordField, RegistrationPasswordRules, useEmailVerification } from "../../../components/auth/AccountFields";
import { PrivacyPolicyLink } from "../../../components/legal/PrivacyPolicyLink";
import { AlertBanner } from "../../../components/ui/alert-banner";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { formatPlanAmount, formatPlanLabel, normalizeOwnerPlan } from "../../../lib/subscriptions";
import { WELCOME_CREDIT_DAYS, WELCOME_CREDIT_PAISE } from "../../../lib/welcome-credit";

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100)
    .refine((value) => !/\d/.test(value), { message: "Name should not contain numbers." }),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters.")
    .regex(/[A-Z]/, "Add an uppercase letter.")
    .regex(/[a-z]/, "Add a lowercase letter.")
    .regex(/[0-9]/, "Add a number.")
    .regex(/[^A-Za-z0-9]/, "Add a special character."),
  confirmPassword: z.string(),
  consentGiven: z.boolean().refine(Boolean, { message: "Agree to the Privacy Policy to continue." }),
}).refine((data) => data.password === data.confirmPassword, {
  path: ["confirmPassword"], message: "Passwords do not match.",
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  return <Suspense fallback={<AccountLoading />}><OwnerRegistration /></Suspense>;
}

function OwnerRegistration() {
  const router = useRouter();
  const params = useSearchParams();
  const plan = normalizeOwnerPlan(params.get("plan") ?? "free");
  const yearly = params.get("billingCycle") === "yearly" && plan !== "free";
  const [error, setError] = useState("");
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [redirecting, setRedirecting] = useState(false);
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { consentGiven: false, email: "", password: "", confirmPassword: "" },
    mode: "onChange",
    delayError: 350,
  });
  const verification = useEmailVerification(watch("email"));
  const busy = isSubmitting || redirecting;
  const verificationError = /verify your email/i.test(error);

  async function onSubmit(data: RegisterForm) {
    if (busy) return;
    if (!verification.verified) {
      setError("Verify your email address before creating your account.");
      return;
    }
    setError("");
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: data.fullName,
          email: data.email,
          password: data.password,
          consentGiven: data.consentGiven,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (/verify your email/i.test(result.error ?? "")) verification.reset();
        const details = Array.isArray(result.details)
          ? result.details.map((item: string | { message?: string }) => typeof item === "string" ? item : item?.message).filter(Boolean)
          : [];
        setError(details.join(" ") || result.error || "Could not create your account.");
        return;
      }
      // Analytics must never interrupt a successful signup.
      try {
        track("Owner registered");
      } catch {
        // The account was created even if analytics is unavailable.
      }
      if (result.requiresEmailConfirmation) {
        setConfirmationEmail(data.email);
        return;
      }
      setRedirecting(true);
      router.replace("/onboarding");
    } catch {
      setError("Could not create your account. Check your connection and try again.");
    }
  }

  if (confirmationEmail) {
    return (
      <>
        <div className="account-heading">
          <h1>Check your inbox</h1>
          <p>Open the confirmation link sent to <strong>{confirmationEmail}</strong> to finish setting up your owner account.</p>
        </div>
        <Button asChild className="h-12 w-full"><Link href="/login">Return to sign in</Link></Button>
      </>
    );
  }

  return (
    <>
      <div className="account-heading">
        <h1>Create owner account</h1>
        {params.has("plan") && (
          <p>Selected plan: <strong className="font-semibold text-primary">{formatPlanLabel(plan)}{yearly && " · Yearly"}</strong></p>
        )}
        {!yearly && plan !== "institution" && (
          <p className="flex items-start gap-2">
            <Gift aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              New owners get <strong className="font-semibold text-foreground">{formatPlanAmount(WELCOME_CREDIT_PAISE)} in welcome credit</strong> after
              phone verification. Use it within {WELCOME_CREDIT_DAYS} days for your first month of Starter, Micro or Pro.
            </span>
          </p>
        )}
      </div>
      <form className="account-form" noValidate onSubmit={handleSubmit(onSubmit)}>
        <div className="account-field">
          <Label htmlFor="fullName">Full name</Label>
          <div className="account-input">
            <UserRound aria-hidden="true" />
            <Input id="fullName" autoComplete="name" placeholder="Your full name" maxLength={100}
              {...register("fullName")} required aria-invalid={!!errors.fullName}
              aria-describedby={errors.fullName ? "fullName-error" : undefined} />
          </div>
          {errors.fullName && <p role="alert" id="fullName-error" className="field-error">{errors.fullName.message}</p>}
        </div>

        <div className="account-field">
          <Label htmlFor="email">Email address</Label>
          <div className="account-verify-row">
            <div className="account-input">
              <Mail aria-hidden="true" />
              <Input id="email" type="email" placeholder="you@example.com" autoComplete="email"
                {...register("email", { onChange: () => setError("") })} readOnly={verification.busy || busy}
                required aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} />
            </div>
            {verification.control}
          </div>
          {errors.email && <p role="alert" id="email-error" className="field-error">{errors.email.message}</p>}
        </div>

        <div className="account-field">
          <Label htmlFor="password">Password</Label>
          <PasswordField id="password" autoComplete="new-password" placeholder="Create a password"
            {...register("password", { deps: ["confirmPassword"] })} required
            aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} />
          <RegistrationPasswordRules password={watch("password")} owner />
          {errors.password && <p role="alert" id="password-error" className="field-error">{errors.password.message}</p>}
        </div>
        <div className="account-field">
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <PasswordField id="confirmPassword" autoComplete="new-password" placeholder="Repeat your password"
            {...register("confirmPassword")} required aria-invalid={!!errors.confirmPassword}
            aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined} />
          {errors.confirmPassword && <p role="alert" id="confirmPassword-error" className="field-error">{errors.confirmPassword.message}</p>}
        </div>
        <div>
          <div className="account-consent">
            <input id="consentGiven" type="checkbox" {...register("consentGiven")} required
              aria-invalid={!!errors.consentGiven} aria-describedby={errors.consentGiven ? "consentGiven-error" : undefined} />
            <div>
              <label htmlFor="consentGiven">I agree to NestDesk’s </label>
              <PrivacyPolicyLink /> <label htmlFor="consentGiven">and consent to the use of my personal data for property management.</label>
            </div>
          </div>
          {errors.consentGiven && <p role="alert" id="consentGiven-error" className="field-error mt-1">{errors.consentGiven.message}</p>}
        </div>
        {error && !(verificationError && verification.verified) && (
          <AlertBanner variant={verificationError ? "warning" : "error"} className="mb-0">{error}</AlertBanner>
        )}
        <Button type="submit" className="account-submit" disabled={busy || verification.busy}>
          {busy ? <><Loader2 className="animate-spin" /> Creating account…</> : <>Create account <ArrowRight /></>}
        </Button>
      </form>
      <p className="account-footer">Already have an account? <Link href="/login">Sign in</Link></p>
      {verification.dialog}
    </>
  );
}
