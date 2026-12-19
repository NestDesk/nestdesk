"use client";

import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Building2, ChevronRight, KeyRound, Loader2, Mail } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AccountLoading } from "../../../components/auth/AccountFrame";
import { PasswordField } from "../../../components/auth/AccountFields";
import { AlertBanner } from "../../../components/ui/alert-banner";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});
type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  return <Suspense fallback={<AccountLoading />}><LoginFormContent /></Suspense>;
}

function LoginFormContent() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const hostel = params.get("hostel");
  const tenantHref = token && hostel
    ? `/tenant/register?${new URLSearchParams({ token, hostel })}`
    : "/join";
  const redirectTo = params.get("redirectTo") ?? (token && hostel ? "/tenant/dashboard" : "/dashboard");
  const authError = params.get("error");
  const [error, setError] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [redirecting, setRedirecting] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });
  const busy = isSubmitting || redirecting;

  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setTimeout(() => {
      setRetryAt(0);
      setError("");
    }, Math.max(0, retryAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [retryAt]);

  async function onSubmit(data: LoginForm) {
    if (busy || retryAt) return;
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, redirectTo }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 429) {
          const seconds = Number(result.retryAfterSeconds) || 900;
          setRetryAt(Date.now() + seconds * 1000);
          setError(result.error ?? "Too many attempts. Please try again later.");
        } else {
          setError(response.status >= 500 ? "Sign-in is unavailable. Please try again." : result.error ?? "Sign in failed.");
        }
        return;
      }
      setRedirecting(true);
      // The server chooses the destination after checking the account role.
      router.replace(result.redirectTo ?? "/dashboard");
    } catch {
      setError("Could not sign in. Check your connection and try again.");
    }
  }

  return (
    <>
      <div className="account-heading">
        <h1>Welcome back</h1>
        <p>Sign in to your owner or tenant account.</p>
      </div>

      {params.get("reason") === "idle" && (
        <AlertBanner variant="warning">You were signed out after 30 minutes of inactivity.</AlertBanner>
      )}
      {params.get("passwordReset") === "success" && (
        <AlertBanner variant="success">Your password was updated. Sign in with your new password.</AlertBanner>
      )}
      {authError === "missing_code" && (
        <AlertBanner variant="error">That sign-in link is incomplete. Please try again.</AlertBanner>
      )}
      {authError === "invalid_link" && (
        <AlertBanner variant="error">That verification or recovery link is no longer valid. Request a new one.</AlertBanner>
      )}
      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      <form className="account-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="account-field">
          <Label htmlFor="email">Email address</Label>
          <div className="account-input">
            <Mail aria-hidden="true" />
            <Input id="email" type="email" autoComplete="email" placeholder="you@example.com"
              {...register("email")} required aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined} />
          </div>
          {errors.email && <p role="alert" id="email-error" className="field-error">{errors.email.message}</p>}
        </div>

        <div className="account-field">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="password">Password</Label>
            <Link href="/forgot-password" className="text-[13px]">Forgot password?</Link>
          </div>
          <PasswordField id="password" autoComplete="current-password" placeholder="Enter your password"
            {...register("password")} required aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "password-error" : undefined} />
          {errors.password && <p role="alert" id="password-error" className="field-error">{errors.password.message}</p>}
        </div>

        <Button type="submit" className="account-submit" disabled={busy || !!retryAt}>
          {busy ? <><Loader2 className="animate-spin" /> Signing in…</> : <>Sign in <ArrowRight /></>}
        </Button>
      </form>

      <div className="account-separator">New to NestDesk?</div>
      <nav className="account-choice-grid" aria-label="Create an account">
        <Link className="account-choice" href="/register">
          <Building2 /> Join as owner <ChevronRight />
        </Link>
        <Link className="account-choice" href={tenantHref}>
          <KeyRound /> Join as tenant <ChevronRight />
        </Link>
      </nav>
    </>
  );
}
