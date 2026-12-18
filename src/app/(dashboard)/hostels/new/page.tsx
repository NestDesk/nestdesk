"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";
import { Label } from "../../../../components/ui/label";
import { BuildingMark } from "../../../../components/hostels/setup/BuildingMark";
import "../../../../components/hostels/properties.css";

const createHostelSchema = z.object({
  hostelName: z.string().min(2, "Enter your property name."),
  propertyType: z.enum(["pg", "hostel", "coliving", "rental"], {
    message: "Select a property type.",
  }),
  address: z.string().min(5, "Enter the full address."),
  city: z.string().min(2, "Enter city."),
  state: z.string().min(2, "Enter state."),
  pincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit pincode."),
});

type CreateHostelForm = z.infer<typeof createHostelSchema>;

const PROPERTY_TYPES = [
  { value: "pg", label: "PG" },
  { value: "hostel", label: "Hostel" },
  { value: "coliving", label: "Co-living" },
  { value: "rental", label: "Rental" },
] as const;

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
      <Label htmlFor={fieldId} className="text-sm font-medium text-foreground/80">
        {label}
      </Label>
      {children}
      {error && (
        <p id={fieldId + "-error"} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function NewPropertyPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [pincodeLookupError, setPincodeLookupError] = useState<string | null>(null);
  const [pincodeLookupLoading, setPincodeLookupLoading] = useState(false);

  const form = useForm<CreateHostelForm>({
    resolver: zodResolver(createHostelSchema),
    defaultValues: {
      propertyType: "pg",
    },
  });

  async function lookupPincodeLocation(pincode: string) {
    if (pincode.length !== 6) {
      return;
    }

    setPincodeLookupLoading(true);
    setPincodeLookupError(null);

    try {
      const response = await fetch(`/api/pincode/${encodeURIComponent(pincode)}`);
      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.error ?? "Unable to resolve this pincode.");
      }

      form.setValue("city", String(json.city ?? form.getValues("city")).trim());
      form.setValue("state", String(json.state ?? form.getValues("state")).trim());
    } catch (error) {
      setPincodeLookupError(error instanceof Error ? error.message : "Unable to resolve this pincode.");
    } finally {
      setPincodeLookupLoading(false);
    }
  }

  async function onSubmit(values: CreateHostelForm) {
    setSaving(true);
    try {
      const res = await fetch("/api/hostels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const json = await res.json();

      if (!res.ok) {
        toast.error(json.error ?? "Could not create property.");
        if (res.status === 409) {
          router.push("/onboarding");
        }
        return;
      }

      toast.success("Property created.");
      window.dispatchEvent(new CustomEvent("hostel-status-changed"));
      router.refresh();
      router.push(json.redirectTo ?? "/hostels");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="first-floors">
      <div className="builder-intro">
        <BuildingMark floors={3} />
        <div>
          <h3>Property details</h3>
          <p>You’ll add floors and rooms next.</p>
        </div>
      </div>
      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-4 space-y-3">
        <Field
          fieldId="hostelName"
          label="Property name"
          error={form.formState.errors.hostelName?.message}
        >
          <Input
            placeholder="Sunrise PG for Boys"
            id="hostelName"
            aria-invalid={!!form.formState.errors.hostelName}
            aria-describedby={form.formState.errors.hostelName ? "hostelName-error" : undefined}
            {...form.register("hostelName")}
          />
        </Field>

        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-foreground/80">Property type</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {PROPERTY_TYPES.map((pt) => (
              <label key={pt.value} className="cursor-pointer">
                <input
                  type="radio"
                  value={pt.value}
                  className="peer sr-only"
                  {...form.register("propertyType")}
                />
                <div className="flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-input py-2 text-center text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 peer-checked:border-primary peer-checked:bg-accent peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 sm:text-sm">
                  {pt.label}
                </div>
              </label>
            ))}
          </div>
          {form.formState.errors.propertyType && (
            <p className="text-xs text-destructive">{form.formState.errors.propertyType.message}</p>
          )}
        </fieldset>

        <Field fieldId="address" label="Full address" error={form.formState.errors.address?.message}>
          <Input
            placeholder="Plot 12, Sector 5, Near Station"
            id="address"
            aria-invalid={!!form.formState.errors.address}
            aria-describedby={form.formState.errors.address ? "address-error" : undefined}
            {...form.register("address")}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3 max-sm:[&>div:first-child]:col-span-full sm:grid-cols-3">
          <Field
            fieldId="pincode"
            label="Pincode"
            error={form.formState.errors.pincode?.message || pincodeLookupError || undefined}
          >
            <Input
              type="tel"
              placeholder="400001"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              id="pincode"
              aria-invalid={!!form.formState.errors.pincode}
              aria-describedby={form.formState.errors.pincode ? "pincode-error" : undefined}
              {...form.register("pincode", {
                setValueAs: (value) =>
                  String(value ?? "")
                    .replace(/\D/g, "")
                    .slice(0, 6),
                onChange: (event) => {
                  const target = event.target as HTMLInputElement;
                  const digits = target.value.replace(/\D/g, "").slice(0, 6);
                  target.value = digits;
                  if (digits.length === 6) {
                    lookupPincodeLocation(digits);
                  }
                },
              })}
            />
            {pincodeLookupLoading ? (
              <p className="text-xs text-muted-foreground">Loading city and state…</p>
            ) : null}
          </Field>
          <Field fieldId="city" label="City" error={form.formState.errors.city?.message}>
            <Input
              placeholder="Mumbai"
              id="city"
              aria-invalid={!!form.formState.errors.city}
              aria-describedby={form.formState.errors.city ? "city-error" : undefined}
              {...form.register("city")}
            />
          </Field>
          <Field fieldId="state" label="State" error={form.formState.errors.state?.message}>
            <Input
              placeholder="Maharashtra"
              id="state"
              aria-invalid={!!form.formState.errors.state}
              aria-describedby={form.formState.errors.state ? "state-error" : undefined}
              {...form.register("state")}
            />
          </Field>
        </div>

        <div className="plan-footer">
          <Button asChild variant="ghost" size="sm"><Link href="/hostels">Cancel</Link></Button>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                Create &amp; continue <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
