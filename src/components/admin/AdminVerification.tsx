"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { createClient } from "../../lib/supabase/client";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { AdminInfo } from "./AdminInfo";

type Props = {
  children?: ReactNode;
  submitLabel: string;
  onVerified: () => Promise<void>;
};

// The code goes directly to Supabase Auth. Neither the code nor enrollment
// secret is sent to an application API, persisted in state after use or logged.
export function AdminVerification({ children, submitLabel, onVerified }: Props) {
  const [factor, setFactor] = useState<{ id: string; qr?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    const form = event.currentTarget;
    try {
      const { mfa } = createClient().auth;
      if (!factor) {
        const factors = await mfa.listFactors();
        if (factors.error) throw new Error("Could not load your authenticator. Sign in again.");
        const current = factors.data.totp[0];
        if (current) {
          setFactor({ id: current.id });
        } else {
          const enrollment = await mfa.enroll({ factorType: "totp", issuer: "NestDesk Admin" });
          if (enrollment.error)
            throw new Error(
              "Could not set up an authenticator. Check MFA availability with your administrator.",
            );
          setFactor({ id: enrollment.data.id, qr: enrollment.data.totp.qr_code });
        }
        return;
      }
      const code = String(new FormData(form).get("totp"));
      const { error } = await mfa.challengeAndVerify({ factorId: factor.id, code });
      const field = form.elements.namedItem("totp");
      if (field instanceof HTMLInputElement) field.value = "";
      if (error) throw new Error("Verification failed. Wait for a new authenticator code and try again.");
      setFactor(null);
      await onVerified();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Verification unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {children}
      <div className="rounded-xl border bg-muted/30 p-4">
        <div className="flex items-center gap-2 text-sm font-medium">
          <ShieldCheck className="size-4 text-primary" /> Verify your identity
          <AdminInfo
            label="Authenticator verification"
            text="Use your own authenticator, never the customer's. A fresh two-factor verification is required for this action."
          />
        </div>
        {!factor && (
          <p className="mt-1 text-xs text-muted-foreground">
            Continue to verify your authenticator, or set one up on your staff account.
          </p>
        )}
        {factor?.qr && (
          <div className="my-3 space-y-2 text-sm">
            <p>Scan once with your authenticator app. Keep the QR code private.</p>
            <img
              src={factor.qr}
              width="184"
              height="184"
              className="rounded-md bg-white p-2"
              alt="Authenticator enrollment QR code"
            />
          </div>
        )}
        {factor && (
          <label className="mt-3 block text-sm">
            Your six-digit code
            <Input
              autoFocus
              required
              name="totp"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              className="mt-1 max-w-48 tracking-widest"
            />
          </label>
        )}
      </div>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Checking…" : factor ? submitLabel : "Continue to verification"}
      </Button>
    </form>
  );
}
