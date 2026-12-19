"use client";

import * as React from "react";
import { LockKeyhole, RefreshCw } from "lucide-react";
import { Button } from "./button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./dialog";
import { Input } from "./input";

interface VerificationCodeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  otpCode: string;
  onOtpChange: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  sendingOtp: boolean;
  verifyingOtp: boolean;
  otpSent: boolean;
}

export function VerificationCodeDialog({
  open,
  onOpenChange,
  title,
  description,
  otpCode,
  onOtpChange,
  onVerify,
  onResend,
  sendingOtp,
  verifyingOtp,
  otpSent,
}: VerificationCodeDialogProps) {
  const [secondsLeft, setSecondsLeft] = React.useState(180);
  const [resends, setResends] = React.useState(0);

  React.useEffect(() => {
    // Reopening the same challenge must not restart the countdown.
    setSecondsLeft(180);
    if (!otpSent) return;
    const deadline = Date.now() + 180_000;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (!remaining) window.clearInterval(timer);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [otpSent, resends]);

  function updateDigit(index: number, value: string) {
    const digits = value.replace(/\D/g, "");
    if (digits.length >= 6) {
      onOtpChange(digits.slice(-6));
      return;
    }
    const cleaned = digits.slice(0, 1);
    const next = otpCode.slice(0, index) + cleaned + otpCode.slice(index + 1);
    onOtpChange(next.slice(0, 6));

    if (cleaned && index < 5) {
      const input = document.getElementById(
        `otp-digit-${index + 1}`,
      ) as HTMLInputElement | null;
      input?.focus();
      input?.select();
    }
  }

  function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      const hasValueAtCurrent = Boolean(otpCode[index]);
      const targetIndex = hasValueAtCurrent ? index : Math.max(0, index - 1);
      const next = otpCode.slice(0, targetIndex) + otpCode.slice(targetIndex + 1);
      onOtpChange(next);

      const input = document.getElementById(
        `otp-digit-${targetIndex}`,
      ) as HTMLInputElement | null;
      input?.focus();
      input?.select();
    }

    if (event.key === "ArrowLeft" && index > 0) {
      const input = document.getElementById(
        `otp-digit-${index - 1}`,
      ) as HTMLInputElement | null;
      input?.focus();
      input?.select();
    }

    if (event.key === "ArrowRight" && index < 5) {
      const input = document.getElementById(
        `otp-digit-${index + 1}`,
      ) as HTMLInputElement | null;
      input?.focus();
      input?.select();
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    onOtpChange(pasted);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-md rounded-3xl border border-border/70 bg-background p-0 shadow-2xl shadow-black/10 dark:shadow-black/30"
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <div className="min-w-0 p-5 sm:p-6">
          <DialogHeader className="space-y-3 text-left">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <LockKeyhole className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <DialogTitle className="text-xl font-semibold">{title}</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                {description}
              </DialogDescription>
            </div>
          </DialogHeader>

          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-6 gap-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <Input
                  key={index}
                  id={`otp-digit-${index}`}
                  aria-label={`Verification code digit ${index + 1}`}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otpCode[index] ?? ""}
                  onChange={(event) => updateDigit(index, event.target.value)}
                  onKeyDown={(event) => handleKeyDown(index, event)}
                  onPaste={handlePaste}
                  className="h-12 rounded-xl border-input bg-muted/30 px-0 text-center text-lg font-semibold shadow-none focus-visible:border-primary focus-visible:ring-primary/20"
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{otpSent ? "OTP sent successfully." : "We’ll send a fresh code if needed."}</span>
              <button
                type="button"
                onClick={() => {
                  setResends((count) => count + 1);
                  onResend();
                }}
                disabled={sendingOtp || verifyingOtp || secondsLeft > 0}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-foreground/80 transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {sendingOtp
                  ? "Sending..."
                  : secondsLeft > 0
                    ? `Resend in ${secondsLeft}s`
                    : "Resend OTP"}
              </button>
            </div>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
              <Button
                type="button"
                className="rounded-xl"
                onClick={onVerify}
                disabled={sendingOtp || verifyingOtp || otpCode.length !== 6}
              >
                {verifyingOtp ? "Verifying..." : "Verify OTP"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
