"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { CheckCircle2, Loader2, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { cn } from "../../lib/utils";
import { TopBar } from "../../components/layout/TopBar";
import { OtpVerificationDialog } from "../../components/ui/otp-verification-dialog";

// ── Zod schemas per step ─────────────────────────────────────────────────────
const ownerSchema = z.object({
  phone: z.string().regex(/^\d{10}$/, "Enter a valid 10-digit phone number."),
  addressLine1: z.string().min(5, "Enter address line 1."),
  addressLine2: z.string().max(150).optional(),
  landmark: z.string().max(100).optional(),
  city: z.string().min(2, "Enter your city."),
  state: z.string().min(2, "Enter your state."),
  ownerPincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit pincode."),
});

type OwnerForm = z.infer<typeof ownerSchema>;

type PhoneProof = { phone: string; token: string };
type Operation = "sending" | "verifying" | "saving";

const DRAFT_PREFIX = "nestdesk:onboarding:draft:v2:";

function readDraft(userId: string) {
  try {
    const raw = localStorage.getItem(DRAFT_PREFIX + userId);
    return raw ? ownerSchema.safeParse(JSON.parse(raw)).data : null;
  } catch {
    return null;
  }
}

function updateDraft(userId: string, data?: OwnerForm) {
  try {
    if (data) localStorage.setItem(DRAFT_PREFIX + userId, JSON.stringify(data));
    else localStorage.removeItem(DRAFT_PREFIX + userId);
  } catch {
    // Browser storage is optional; it must never block saving or redirecting.
  }
}

type OnboardingPrefillResponse = {
  success: boolean;
  userId: string;
  ownerName?: string;
  onboardingCompleted: boolean;
  ownerData: OwnerForm | null;
  redirectTo?: string;
};

// ── Step indicator ────────────────────────────────────────────────────────────
function StepIndicator({ current }: { current: number }) {
  const steps = [
    { icon: CheckCircle2, label: "Your details" },
    { icon: CheckCircle2, label: "All set" },
  ];

  return (
    <div className="mb-8 flex items-center justify-center gap-2">
      {steps.map(({ icon: Icon, label }, i) => {
        const stepNum = i + 1;
        const isDone = current > stepNum;
        const isActive = current === stepNum;
        return (
          <div key={label} className="flex items-center gap-2">
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all",
                  isDone &&
                    "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                  isActive && "border-primary bg-primary/10 text-primary",
                  !isDone &&
                    !isActive &&
                    "border-border bg-muted text-muted-foreground",
                )}
              >
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
              </div>
              <span
                className={cn(
                  "text-[10px] font-medium",
                  isDone && "text-emerald-600 dark:text-emerald-400",
                  isActive && "text-foreground",
                  !isDone && !isActive && "text-muted-foreground",
                )}
              >
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={cn(
                  "mb-4 h-px w-10 transition-all",
                  isDone ? "bg-emerald-500/40" : "bg-border",
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Reusable field wrapper ────────────────────────────────────────────────────
function Field({
  fieldId,
  label,
  error,
  children,
}: {
  fieldId: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={fieldId} className="text-sm font-medium text-foreground">{label}</Label>
      {children}
      {error && <p id={fieldId + "-error"} className="field-error" role="alert">{error}</p>}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [operation, setOperation] = useState<Operation | null>(null);
  const busy = useRef(false);
  const [challenge, setChallenge] = useState<{ phone: string; reqId: string } | null>(null);
  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [proof, setProof] = useState<PhoneProof | null>(null);
  const [userId, setUserId] = useState("");
  const [ownerName, setOwnerName] = useState("Owner");
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pincodeLookupError, setPincodeLookupError] = useState<string | null>(null);
  const [pincodeLookupLoading, setPincodeLookupLoading] = useState(false);
  const pincodeRequest = useRef<AbortController | null>(null);

  const ownerForm = useForm<OwnerForm>({ resolver: zodResolver(ownerSchema) });
  const { reset } = ownerForm;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function bootstrap() {
      try {
        const prefillRes = await fetch("/api/onboarding", {
          cache: "no-store",
          signal,
        });

        if (signal.aborted) return;
        if (prefillRes.status === 401) {
          router.replace("/login");
          return;
        }

        if (!prefillRes.ok) {
          throw new Error("Failed to fetch onboarding data.");
        }

        const prefill = (await prefillRes.json()) as OnboardingPrefillResponse;
        if (signal.aborted) return;
        if (!prefill.success || !prefill.userId) throw new Error("Missing owner account.");

        if (prefill.onboardingCompleted) {
          updateDraft(prefill.userId);
          router.replace(prefill.redirectTo ?? "/dashboard");
          return;
        }

        const data = readDraft(prefill.userId) ?? prefill.ownerData;
        if (data) reset(data);
        setOwnerName(prefill.ownerName?.trim() || "Owner");
        setUserId(prefill.userId);
      } catch {
        if (!signal.aborted) setLoadFailed(true);
      }
    }

    void bootstrap();
    return () => {
      controller.abort();
      pincodeRequest.current?.abort();
    };
  }, [attempt, reset, router]);

  async function lookupPincodeLocation(pincode: string) {
    pincodeRequest.current?.abort();
    setPincodeLookupError(null);
    ownerForm.setValue("city", "");
    ownerForm.setValue("state", "");
    if (pincode.length !== 6) {
      setPincodeLookupLoading(false);
      return;
    }

    const controller = new AbortController();
    pincodeRequest.current = controller;
    const { signal } = controller;
    setPincodeLookupLoading(true);
    try {
      const response = await fetch(`/api/pincode/${encodeURIComponent(pincode)}`, { signal });
      const json = await response.json();
      if (signal.aborted || ownerForm.getValues("ownerPincode") !== pincode) return;
      if (!response.ok || !json.city?.trim() || !json.state?.trim()) {
        throw new Error(json.error ?? "Could not find city and state.");
      }

      ownerForm.setValue("city", json.city.trim(), { shouldValidate: true });
      ownerForm.setValue("state", json.state.trim(), { shouldValidate: true });
    } catch (error) {
      if (!signal.aborted) {
        setPincodeLookupError(error instanceof Error ? error.message : "Pincode lookup failed.");
      }
    } finally {
      if (!signal.aborted) setPincodeLookupLoading(false);
    }
  }

  async function runOperation(next: Operation, run: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setOperation(next);
    try {
      await run();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      busy.current = false;
      setOperation(null);
    }
  }

  function handleSendOtp() {
    const phone = ownerForm.getValues("phone");
    if (!/^\d{10}$/.test(phone)) {
      toast.error("Enter a valid 10-digit phone number before requesting OTP.");
      return;
    }

    return runOperation("sending", async () => {
      setChallenge(null);
      setOtpCode("");
      const response = await fetch("/api/auth/phone-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, purpose: "register-owner-phone" }),
      });
      const json = await response.json();
      if (phone !== ownerForm.getValues("phone")) return;
      if (!response.ok || typeof json.reqId !== "string" || !json.reqId) {
        setOtpDialogOpen(false);
        toast.error(json.error ?? "Could not send OTP.");
        return;
      }

      setChallenge({ phone, reqId: json.reqId });
      setOtpDialogOpen(true);
      toast.success(json.message ?? "OTP sent to your WhatsApp number.");
      if (json.devOtpHint) toast.success(`DEV OTP: ${json.devOtpHint}`);
    });
  }

  function handleVerifyOtp() {
    if (!challenge || challenge.phone !== ownerForm.getValues("phone")) return;
    if (!/^\d{6}$/.test(otpCode)) {
      toast.error("Enter the 6-digit OTP code.");
      return;
    }

    return runOperation("verifying", async () => {
      const { phone, reqId } = challenge;
      const response = await fetch("/api/auth/phone-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, otpCode, reqId, purpose: "register-owner-phone" }),
      });
      const json = await response.json();
      if (phone !== ownerForm.getValues("phone")) return;
      const token = json.phoneVerificationToken;
      if (!response.ok || typeof token !== "string" || !token) {
        toast.error(json.error ?? "OTP verification failed.");
        return;
      }

      const verified = { phone, token };
      setProof(verified);
      setChallenge(null);
      setOtpCode("");
      setOtpDialogOpen(false);
      await ownerForm.handleSubmit((data) => saveOwner(data, verified))();
    });
  }

  async function handleOwnerSubmit(data: OwnerForm) {
    if (proof && proof.phone === data.phone) {
      await runOperation("saving", () => saveOwner(data, proof));
    } else if (challenge?.phone === data.phone) {
      setOtpDialogOpen(true);
    } else {
      await handleSendOtp();
    }
  }

  async function saveOwner(data: OwnerForm, verified: PhoneProof) {
    if (verified.phone !== data.phone || data.phone !== ownerForm.getValues("phone")) return;
    setOperation("saving");
    updateDraft(userId, data);
    const res = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, phoneVerificationToken: verified.token }),
    });
    if (res.status === 401) {
      router.replace("/login?redirectTo=/onboarding");
      return;
    }
    if (res.status === 422) setProof(null);
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error ?? "Setup failed. Please try again.");
      return;
    }

    updateDraft(userId);
    setStep(2);
    setTimeout(() => router.replace(json.redirectTo ?? "/dashboard"), 2000);
  }

  const welcomeName = ownerName.trim() || "Owner";
  const ownerInitial = welcomeName.charAt(0).toUpperCase();

  if (!userId) {
    return (
      <div className="onboarding min-h-dvh bg-background px-4 pt-6">
        <div className="mx-auto flex h-[70vh] w-full max-w-lg items-center justify-center rounded-2xl border bg-card">
          {loadFailed ? (
            <div className="space-y-3 text-center">
              <p role="alert">Could not load your account details.</p>
              <Button variant="outline" onClick={() => {
                setLoadFailed(false);
                setAttempt((value) => value + 1);
              }}>Try again</Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading onboarding...
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="onboarding min-h-dvh bg-background px-4 pb-8">
      <TopBar title="Onboarding" />

      <div className="relative z-10 mt-2 mx-auto w-full max-w-lg">
        <StepIndicator current={step} />

        {/* ── Step 1: Owner details ───────────────────────────────────────── */}
        {step === 1 && (
          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            <div className="mb-6 rounded-2xl border bg-muted/40 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary ring-1 ring-primary/30">
                  {ownerInitial}
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Welcome
                  </p>
                  <p className="text-base font-semibold text-foreground">
                    {welcomeName}{" "}
                    <span className="text-muted-foreground">(Owner)</span>
                  </p>
                </div>
              </div>
            </div>

            <h4 className="mb-1 text-md font-semibold text-foreground">
              Tell us about your details
            </h4>
            <div className="my-4 h-px w-full bg-border" />
            <form
              onSubmit={ownerForm.handleSubmit(handleOwnerSubmit)}
              className="space-y-4"
            >
              <Field fieldId="phone"
                label="Phone number"
                error={ownerForm.formState.errors.phone?.message}
              >
                <div className="flex overflow-hidden rounded-xl border bg-background transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
                  <span className="flex items-center border-r border-border px-3 text-sm font-medium text-muted-foreground">
                    +91
                  </span>
                  <Input
                    type="tel"
                    readOnly={!!operation}
                    placeholder="9876543210"
                    autoComplete="tel-national"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={10}
                    className="rounded-none border-0 bg-transparent text-foreground placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
                    id="phone" aria-invalid={!!ownerForm.formState.errors.phone} aria-describedby={ownerForm.formState.errors.phone ? "phone-error" : undefined} {...ownerForm.register("phone", {
                      setValueAs: (value) =>
                        String(value ?? "")
                          .replace(/\D/g, "")
                          .slice(0, 10),
                      onChange: (event) => {
                        const target = event.target as HTMLInputElement;
                        target.value = target.value.replace(/\D/g, "").slice(0, 10);
                        setProof(null);
                        setChallenge(null);
                        setOtpCode("");
                      },
                    })}
                  />
                </div>
                <div className="mt-2">
                  <span className="text-xs text-muted-foreground">
                    {proof
                      ? <>Phone verified <CheckCircle2 className="inline size-4 text-success" /></>
                      : "A WhatsApp OTP prompt will appear when you finish setup."}
                  </span>
                </div>
              </Field>


              <Field fieldId="addressLine1"
                label="Address line 1"
                error={ownerForm.formState.errors.addressLine1?.message}
              >
                <Input
                  placeholder="176/1 Atif Vihar, Opp BBD University"
                  className="rounded-xl border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
                  id="addressLine1" aria-invalid={!!ownerForm.formState.errors.addressLine1} aria-describedby={ownerForm.formState.errors.addressLine1 ? "addressLine1-error" : undefined} {...ownerForm.register("addressLine1")}
                />
              </Field>

              <Field fieldId="addressLine2"
                label="Address line 2 (optional)"
                error={ownerForm.formState.errors.addressLine2?.message}
              >
                <Input
                  placeholder="Area / locality"
                  className="rounded-xl border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
                  id="addressLine2" aria-invalid={!!ownerForm.formState.errors.addressLine2} aria-describedby={ownerForm.formState.errors.addressLine2 ? "addressLine2-error" : undefined} {...ownerForm.register("addressLine2")}
                />
              </Field>

              <Field fieldId="landmark"
                label="Landmark (optional)"
                error={ownerForm.formState.errors.landmark?.message}
              >
                <Input
                  placeholder="Near main gate"
                  className="rounded-xl border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
                  id="landmark" aria-invalid={!!ownerForm.formState.errors.landmark} aria-describedby={ownerForm.formState.errors.landmark ? "landmark-error" : undefined} {...ownerForm.register("landmark")}
                />
              </Field>

              <Field fieldId="ownerPincode"
                label="Pincode"
                error={
                  ownerForm.formState.errors.ownerPincode?.message ||
                  pincodeLookupError ||
                  undefined
                }
              >
                <Input
                  placeholder="226010"
                  inputMode="numeric"
                  maxLength={6}
                  className="rounded-xl border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
                  id="ownerPincode" aria-invalid={!!ownerForm.formState.errors.ownerPincode} aria-describedby={ownerForm.formState.errors.ownerPincode ? "ownerPincode-error" : undefined} {...ownerForm.register("ownerPincode", {
                    setValueAs: (value) =>
                      String(value ?? "")
                        .replace(/\D/g, "")
                        .slice(0, 6),
                    onChange: (event) => {
                      const target = event.target as HTMLInputElement;
                      target.value = target.value.replace(/\D/g, "").slice(0, 6);
                      void lookupPincodeLocation(target.value);
                    },
                  })}
                />
                {pincodeLookupLoading ? (
                  <p className="text-xs text-muted-foreground">
                    Loading city and state...
                  </p>
                ) : null}
                {pincodeLookupError && (
                  <Button type="button" variant="outline" size="sm"
                    onClick={() => lookupPincodeLocation(ownerForm.getValues("ownerPincode"))}>
                    Retry pincode lookup
                  </Button>
                )}
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field fieldId="city" label="City" error={ownerForm.formState.errors.city?.message}>
                  <Input
                    readOnly
                    placeholder="Lucknow"
                    className="rounded-xl border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
                    id="city" aria-invalid={!!ownerForm.formState.errors.city} aria-describedby={ownerForm.formState.errors.city ? "city-error" : undefined} {...ownerForm.register("city")}
                  />
                </Field>
                <Field fieldId="state"
                  label="State"
                  error={ownerForm.formState.errors.state?.message}
                >
                  <Input
                    readOnly
                    placeholder="Uttar Pradesh"
                    className="rounded-xl border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
                    id="state" aria-invalid={!!ownerForm.formState.errors.state} aria-describedby={ownerForm.formState.errors.state ? "state-error" : undefined} {...ownerForm.register("state")}
                  />
                </Field>
              </div>

              <Button
                type="submit"
                disabled={!!operation || pincodeLookupLoading || !!pincodeLookupError}
                className="mt-2 w-full rounded-xl font-semibold"
              >
                {operation ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {operation === "sending" ? "Sending OTP..." : operation === "verifying" ? "Verifying..." : "Saving..."}
                  </>
                ) : (
                  <>
                    Finish setup
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            <OtpVerificationDialog
              open={otpDialogOpen && (!!challenge || operation === "sending")}
              onOpenChange={(open) => {
                if (busy.current) return;
                setOtpDialogOpen(open);
                if (!open) {
                  setOtpCode("");
                }
              }}
              phone={ownerForm.getValues("phone")?.replace(/\D/g, "") ?? ""}
              otpCode={otpCode}
              onOtpChange={setOtpCode}
              onVerify={handleVerifyOtp}
              onResend={handleSendOtp}
              sendingOtp={operation === "sending"}
              verifyingOtp={operation === "verifying"}
              otpSent={!!challenge}
            />
          </div>
        )}

        {/* ── Step 2: Success ─────────────────────────────────────────────── */}
        {step === 2 && (
          <div className="rounded-2xl border border-emerald-500/20 bg-card p-8 text-center shadow-sm">
            <div className="mb-4 flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-8 w-8" />
              </div>
            </div>
            <h2 className="mb-2 text-xl font-bold text-foreground">
              You&apos;re all set! <CheckCircle2 className="inline size-5 text-success" />
            </h2>
            <p className="mb-2 text-sm text-muted-foreground">
              Your owner profile is ready. Taking you to the dashboard...
            </p>
            <Loader2 className="mx-auto h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        )}
      </div>
    </div>
  );
}
