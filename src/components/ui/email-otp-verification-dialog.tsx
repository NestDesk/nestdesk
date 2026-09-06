"use client";

import { VerificationCodeDialog } from "./verification-code-dialog";

interface EmailOtpVerificationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email: string;
  otpCode: string;
  onOtpChange: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  sendingOtp: boolean;
  verifyingOtp: boolean;
  otpSent: boolean;
}

export function EmailOtpVerificationDialog({
  open,
  onOpenChange,
  email,
  otpCode,
  onOtpChange,
  onVerify,
  onResend,
  sendingOtp,
  verifyingOtp,
  otpSent,
}: EmailOtpVerificationDialogProps) {
  return (
    <VerificationCodeDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Verify your email"
      description={`Enter the 6-digit code sent to ${email || "your email address"}.`}
      otpCode={otpCode}
      onOtpChange={onOtpChange}
      onVerify={onVerify}
      onResend={onResend}
      sendingOtp={sendingOtp}
      verifyingOtp={verifyingOtp}
      otpSent={otpSent}
    />
  );
}
