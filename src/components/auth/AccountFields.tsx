"use client";

import { forwardRef, useEffect, useState, type ComponentPropsWithoutRef } from "react";
import { Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { EmailOtpVerificationDialog } from "../ui/email-otp-verification-dialog";
import { Input } from "../ui/input";
import { VerifiedBadge } from "../ui/verified-badge";
import { PasswordStrength, type StrengthRule } from "./PasswordStrength";

export const PasswordField = forwardRef<HTMLInputElement, ComponentPropsWithoutRef<typeof Input>>(
  function PasswordField({ className, ...props }, ref) {
    const [visible, setVisible] = useState(false);
    const confirm = props.name === "confirmPassword" || props.id === "confirmPassword";
    return (
      <div className="account-input">
        <LockKeyhole aria-hidden="true" />
        <Input {...props} ref={ref} type={visible ? "text" : "password"} className={cn("pr-11", className)} />
        <button type="button" aria-controls={props.id}
          aria-label={`${visible ? "Hide" : "Show"} ${confirm ? "confirmed password" : "password"}`}
          onClick={() => setVisible((current) => !current)}>
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      </div>
    );
  },
);

const passwordRules: StrengthRule[] = [
  { label: "8+ characters", test: (value) => value.length >= 8 },
  { label: "Uppercase", test: (value) => /[A-Z]/.test(value) },
  { label: "Lowercase", test: (value) => /[a-z]/.test(value) },
  { label: "Number", test: (value) => /[0-9]/.test(value) },
];
const ownerRules = [...passwordRules, { label: "Symbol", test: (value: string) => /[^A-Za-z0-9]/.test(value) }];

export function RegistrationPasswordRules({ password, owner = false }: { password: string; owner?: boolean }) {
  return (
    <div className="account-rules">
      <PasswordStrength
        password={password} rules={owner ? ownerRules : passwordRules}
        filledClassByScore={["", "bg-warning", "bg-warning", "bg-primary", "bg-brand", "bg-brand"]}
      />
    </div>
  );
}

const emailSchema = z.string().email();

// Both signup routes use the same email challenge and 15-minute verification cookie.
export function useEmailVerification(email: string) {
  const address = (email ?? "").trim().toLowerCase();
  const [verifiedAddress, setVerifiedAddress] = useState("");
  const [destination, setDestination] = useState("");
  const [code, setCode] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<"send" | "verify" | null>(null);
  const busy = pending !== null;
  const verified = Boolean(address) && verifiedAddress === address;
  const sent = Boolean(address) && destination === address;

  function reset() {
    setVerifiedAddress("");
    setDestination("");
    setCode("");
    setOpen(false);
  }

  useEffect(() => {
    if (!verifiedAddress) return;
    const timer = window.setTimeout(() => setVerifiedAddress(""), 15 * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [verifiedAddress]);

  async function send() {
    if (busy || !emailSchema.safeParse(address).success) return;
    setPending("send");
    try {
      const response = await fetch("/api/auth/email-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: address }),
      });
      const result = await response.json();
      if (!response.ok) {
        toast.error(result.error ?? "Could not send the email code.");
        return;
      }
      setDestination(address);
      setCode("");
      setOpen(true);
      if (result.devOtpHint) toast.success(`DEV OTP: ${result.devOtpHint}`);
    } catch {
      toast.error("Could not send the code. Check your connection and try again.");
    } finally {
      setPending(null);
    }
  }

  async function verify() {
    if (!sent || busy || !/^\d{6}$/.test(code)) return;
    setPending("verify");
    try {
      const response = await fetch("/api/auth/email-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: destination, otpCode: code }),
      });
      const result = await response.json();
      if (!response.ok) {
        toast.error(result.error ?? "Could not verify your email.");
        return;
      }
      reset();
      setVerifiedAddress(destination);
      toast.success("Email verified.");
    } catch {
      toast.error("Could not verify the code. Check your connection and try again.");
    } finally {
      setPending(null);
    }
  }

  return {
    verified, busy, reset,
    control: verified ? <VerifiedBadge label="Verified" /> : (
      <Button type="button" variant="outline" disabled={busy || !emailSchema.safeParse(address).success}
        onClick={() => sent ? setOpen(true) : void send()}>
        {pending === "send" && <Loader2 className="animate-spin" />}
        {pending === "send" ? "Sending…" : sent ? "Enter code" : "Verify email"}
      </Button>
    ),
    dialog: (
      <EmailOtpVerificationDialog
        open={open && sent}
        onOpenChange={(next) => { if (!busy) setOpen(next); }}
        email={destination}
        otpCode={code}
        onOtpChange={setCode}
        onVerify={verify}
        onResend={send}
        sendingOtp={pending === "send"}
        verifyingOtp={pending === "verify"}
        otpSent={sent}
      />
    ),
  };
}
