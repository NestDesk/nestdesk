"use client";

import { VerificationCodeDialog } from "./verification-code-dialog";

interface OtpVerificationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  phone: string;
  otpCode: string;
  onOtpChange: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  sendingOtp: boolean;
  verifyingOtp: boolean;
  otpSent: boolean;
}

export function OtpVerificationDialog({
  open,
  onOpenChange,
  phone,
  otpCode,
  onOtpChange,
  onVerify,
  onResend,
  sendingOtp,
  verifyingOtp,
  otpSent,
}: OtpVerificationDialogProps) {
  return (
    <VerificationCodeDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Verify your phone number"
      description={`Enter the 6-digit code sent to +91 ${phone || "your mobile number"}.`}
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
