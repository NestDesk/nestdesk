"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleAlert, MessageCircle, MonitorPlay, Sparkles } from "lucide-react";
import { demoRequestFields, demoRequestSchema, getDemoRequestFieldErrors, type DemoRequestField, type DemoRequestFieldErrors } from "../../lib/demo-requests";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

const emptyValues = { contactName: "", contactEmail: "", contactPhone: "", propertyName: "" };
const inputStyle = "aria-[invalid=true]:border-destructive aria-[invalid=true]:bg-destructive/5 aria-[invalid=true]:hover:border-destructive aria-[invalid=true]:focus-visible:border-destructive aria-[invalid=true]:focus-visible:ring-destructive/30";

function FieldHint({ id, error, children }: { id: string; error?: string; children: string }) {
  return (
    <p id={id} aria-live="polite" className={`flex items-start gap-1.5 text-xs leading-5 ${error ? "font-medium text-destructive" : "text-muted-foreground"}`}>
      {error && <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />}
      {error || children}
    </p>
  );
}

function focusFirstError(form: HTMLFormElement, errors: DemoRequestFieldErrors) {
  const first = demoRequestFields.find((field) => errors[field]);
  if (first) (form.elements.namedItem(first) as HTMLElement | null)?.focus();
}

export function RequestDemoSection() {
  const formRef = useRef<HTMLFormElement>(null);
  const shouldFocusServerError = useRef(false);
  const [values, setValues] = useState(emptyValues);
  const [touched, setTouched] = useState<Partial<Record<DemoRequestField, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<DemoRequestFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const validation = demoRequestSchema.safeParse(values);
  const validationErrors = validation.success ? {} : getDemoRequestFieldErrors(validation.error);
  const fieldError = (field: DemoRequestField) => serverErrors[field] || (touched[field] ? validationErrors[field] : undefined);

  useEffect(() => {
    if (!submitting && shouldFocusServerError.current && formRef.current) {
      shouldFocusServerError.current = false;
      focusFirstError(formRef.current, serverErrors);
    }
  }, [serverErrors, submitting]);

  function changeField(field: DemoRequestField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setServerErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget;
    setTouched(Object.fromEntries(demoRequestFields.map((field) => [field, true])));
    setServerErrors({});
    setError("");
    if (!validation.success) {
      focusFirstError(form, validationErrors);
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/demo-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 400 && data?.fieldErrors && typeof data.fieldErrors === "object") {
          const errors: DemoRequestFieldErrors = {};
          for (const field of demoRequestFields) {
            if (typeof data.fieldErrors[field] === "string") errors[field] = data.fieldErrors[field];
          }
          if (Object.keys(errors).length) {
            shouldFocusServerError.current = true;
            setServerErrors(errors);
            return;
          }
        }
        setError(typeof data?.error === "string" ? data.error : "We couldn't send your request. Please try again.");
        return;
      }
      setValues(emptyValues);
      setTouched({});
      setSubmitted(true);
    } catch {
      setError("We couldn't send your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="request-demo" aria-labelledby="request-demo-heading" className="demo-section border-b">
      <div className="demo-layout mx-auto max-w-7xl">
          <div className="demo-intro">
            <p className="demo-eyebrow"><span aria-hidden="true" /> Meet NestDesk</p>
            <h2 id="request-demo-heading" className="mt-4 max-w-lg">
              A simpler way to manage, <span className="text-primary">made for you.</span>
            </h2>
            <p className="mt-4 max-w-lg text-base leading-7 text-muted-foreground">
              Every property is different. See how NestDesk brings your tenants, rent and daily operations together in a walkthrough tailored to you.
            </p>
            <div className="demo-highlights">
              <div className="demo-highlight">
                <span className="demo-highlight-icon"><Sparkles aria-hidden="true" /></span>
                <div><h3>Free to explore</h3><p>Your personalised demo is completely free, with no commitment.</p></div>
              </div>
              <div className="demo-highlight">
                <span className="demo-highlight-icon"><MonitorPlay aria-hidden="true" /></span>
                <div><h3>See what matters to you</h3><p>Explore the features that fit the way you manage your property.</p></div>
              </div>
              <div className="demo-highlight">
                <span className="demo-highlight-icon"><MessageCircle aria-hidden="true" /></span>
                <div><h3>Talk to a real person</h3><p>Bring your questions; our team is here to help.</p></div>
              </div>
            </div>
          </div>
          <div className="demo-card">
            {submitted ? (
              <div role="status" className="flex h-full min-h-72 flex-col items-start justify-center">
                <CheckCircle2 aria-hidden="true" className="size-11 text-primary" />
                <h3 className="mt-5 text-2xl font-semibold tracking-tight">Your request is in</h3>
                <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">Thanks for your interest in NestDesk. Our team will be in touch to arrange your demo.</p>
                <Button type="button" variant="outline" className="mt-6" onClick={() => setSubmitted(false)}>Send another request</Button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xl font-semibold tracking-tight">Let’s get to know you</h3>
                  <span className="demo-free-label"><Sparkles aria-hidden="true" /> Free demo</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Share a few details and we’ll be in touch to arrange your walkthrough.</p>
                <form ref={formRef} onSubmit={handleSubmit} noValidate className="mt-5">
                  <fieldset disabled={submitting} className="grid min-w-0 gap-x-4 gap-y-5 sm:grid-cols-2">
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="demo-name">Your name</Label>
                      <Input
                        id="demo-name" name="contactName" autoComplete="name" placeholder="Your full name" required maxLength={100}
                        value={values.contactName} onChange={(event) => changeField("contactName", event.target.value)}
                        onBlur={() => setTouched((current) => ({ ...current, contactName: true }))}
                        aria-invalid={!!fieldError("contactName")} aria-describedby="demo-name-hint" className={inputStyle}
                      />
                      <FieldHint id="demo-name-hint" error={fieldError("contactName")}>Use at least 2 characters.</FieldHint>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="demo-email">Email address</Label>
                      <Input
                        id="demo-email" name="contactEmail" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254}
                        value={values.contactEmail} onChange={(event) => changeField("contactEmail", event.target.value)}
                        onBlur={() => setTouched((current) => ({ ...current, contactEmail: true }))}
                        aria-invalid={!!fieldError("contactEmail")} aria-describedby="demo-email-hint" className={inputStyle}
                      />
                      <FieldHint id="demo-email-hint" error={fieldError("contactEmail")}>We’ll use this to follow up.</FieldHint>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="demo-phone">Mobile number</Label>
                      <Input
                        id="demo-phone" name="contactPhone" type="tel" autoComplete="tel" inputMode="tel" placeholder="98765 43210" required maxLength={32}
                        value={values.contactPhone} onChange={(event) => changeField("contactPhone", event.target.value)}
                        onBlur={() => setTouched((current) => ({ ...current, contactPhone: true }))}
                        aria-invalid={!!fieldError("contactPhone")} aria-describedby="demo-phone-hint" className={inputStyle}
                      />
                      <FieldHint id="demo-phone-hint" error={fieldError("contactPhone")}>10 digits; +91, spaces and dashes are okay.</FieldHint>
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="demo-property">Property or business name <span className="font-normal text-muted-foreground">(optional)</span></Label>
                      <Input
                        id="demo-property" name="propertyName" autoComplete="organization" placeholder="Your PG, hostel or business" maxLength={120}
                        value={values.propertyName} onChange={(event) => changeField("propertyName", event.target.value)}
                        onBlur={() => setTouched((current) => ({ ...current, propertyName: true }))}
                        aria-invalid={!!fieldError("propertyName")} aria-describedby="demo-property-hint" className={inputStyle}
                      />
                      <FieldHint id="demo-property-hint" error={fieldError("propertyName")}>Let us know which property you manage.</FieldHint>
                    </div>
                    {error && <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-sm text-destructive sm:col-span-2"><CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{error}</p>}
                    <div className="sm:col-span-2">
                      <Button type="submit" size="lg" className="demo-submit w-full sm:w-auto" disabled={submitting}>
                        {submitting ? "Sending request…" : "Request my free demo"} <ArrowRight aria-hidden="true" />
                      </Button>
                      <p className="mt-3 text-xs leading-5 text-muted-foreground">By submitting, you agree that we may contact you about your request. See our <Link href="/privacy" className="underline underline-offset-2 hover:text-primary">privacy policy</Link>.</p>
                    </div>
                  </fieldset>
                </form>
              </>
            )}
          </div>
      </div>
    </section>
  );
}
