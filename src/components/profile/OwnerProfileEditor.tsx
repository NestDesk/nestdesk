"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { normalizeIndianPhoneDigits } from "../../lib/phone";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

export type OwnerDetails = {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  landmark: string;
  pincode: string;
  city: string;
  state: string;
};

type EditorProps = {
  initial: OwnerDetails;
  email: string;
  draft: OwnerDetails;
  onChange: (changes: Partial<OwnerDetails>) => void;
  onClose: () => void;
  onSave: (details: OwnerDetails) => void;
  saving: boolean;
  disabled: boolean;
  detailsChanged: boolean;
  verification: ReactNode;
};

export function OwnerProfileEditor({
  initial, email, draft, onChange, onClose, onSave, saving, disabled, detailsChanged, verification,
}: EditorProps) {
  const lookup = useRef<AbortController | null>(null);
  const [locationStatus, setLocationStatus] = useState<"idle" | "loading" | "manual" | "invalid">(
    initial.pincode && (!initial.city || !initial.state) ? "manual" : "idle",
  );
  const changedPhone = draft.phone !== initial.phone;
  const validPhone = /^\d{10}$/.test(draft.phone);
  const lookingUp = locationStatus === "loading";
  const canSave = detailsChanged && validPhone && !changedPhone && !disabled && !lookingUp && locationStatus !== "invalid";

  useEffect(() => () => {
    lookup.current?.abort();
    lookup.current = null;
  }, []);

  async function changePincode(pincode: string) {
    lookup.current?.abort();
    lookup.current = null;
    if (pincode === initial.pincode && initial.city && initial.state) {
      onChange({ pincode, city: initial.city, state: initial.state });
      setLocationStatus("idle");
      return;
    }

    // Never submit the previous location with a different PIN code.
    onChange({ pincode, city: "", state: "" });
    if (pincode.length !== 6) {
      setLocationStatus("idle");
      return;
    }

    const controller = new AbortController();
    lookup.current = controller;
    setLocationStatus("loading");
    const timer = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(`/api/pincode/${pincode}`, { signal: controller.signal });
      const data = await response.json();
      if (lookup.current !== controller) return;
      if (response.status === 404 || response.status === 400) {
        setLocationStatus("invalid");
      } else if (!response.ok || !data.city || !data.state) {
        setLocationStatus("manual");
      } else {
        onChange({ city: data.city, state: data.state });
        setLocationStatus("idle");
      }
    } catch {
      if (lookup.current === controller) setLocationStatus("manual");
    } finally {
      window.clearTimeout(timer);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    const details = {
      ...draft,
      fullName: draft.fullName.trim(),
      addressLine1: draft.addressLine1.trim(),
      addressLine2: draft.addressLine2.trim(),
      landmark: draft.landmark.trim(),
      city: draft.city.trim(),
      state: draft.state.trim(),
    };
    if (details.fullName.length < 2) return toast.error("Enter at least two characters for your name.");
    if (details.addressLine1.length < 5) return toast.error("Enter at least five characters for address line 1.");
    if (details.city.length < 2 || details.state.length < 2) return toast.error("Enter your city and state.");
    onSave(details);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="profile-editor max-w-2xl" onInteractOutside={(event) => {
        if (detailsChanged || changedPhone) event.preventDefault();
      }}>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription className="break-words">Email is read-only: {email || "Not added"}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid min-w-0 gap-5">
          <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2" disabled={disabled}>
            <div className="space-y-1.5">
              <Label htmlFor="owner-full-name">Full name</Label>
              <Input id="owner-full-name" required minLength={2} maxLength={100}
                autoComplete="name" value={draft.fullName} onChange={(e) => onChange({ fullName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="owner-phone">Phone number (+91)</Label>
              <Input id="owner-phone" type="tel" inputMode="numeric" autoComplete="tel-national"
                required pattern="[0-9]{10}" placeholder="10-digit number" value={draft.phone}
                aria-invalid={!validPhone}
                onChange={(e) => onChange({ phone: normalizeIndianPhoneDigits(e.target.value).slice(0, 10) })} />
              {!validPhone ? <p className="field-error">Enter a 10-digit mobile number.</p> : verification}
              {validPhone && changedPhone && (
                <p className="text-xs text-muted-foreground">Verifying saves this number immediately.</p>
              )}
            </div>

            <h3 className="col-span-full border-t pt-4 text-sm font-semibold">Address</h3>
            <div className="space-y-1.5">
              <Label htmlFor="owner-address-1">Address line 1</Label>
              <Input id="owner-address-1" autoComplete="address-line1" required minLength={5} maxLength={200}
                value={draft.addressLine1} onChange={(e) => onChange({ addressLine1: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="owner-address-2">Address line 2 (optional)</Label>
              <Input id="owner-address-2" autoComplete="address-line2" maxLength={150}
                value={draft.addressLine2} onChange={(e) => onChange({ addressLine2: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="owner-landmark">Landmark (optional)</Label>
              <Input id="owner-landmark" maxLength={100} value={draft.landmark}
                onChange={(e) => onChange({ landmark: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="owner-pincode">PIN code</Label>
              <Input id="owner-pincode" autoComplete="postal-code" inputMode="numeric" required pattern="[0-9]{6}"
                value={draft.pincode} placeholder="6-digit PIN code" aria-invalid={locationStatus === "invalid"}
                onChange={(e) => void changePincode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
              {lookingUp && <p role="status" className="text-xs text-muted-foreground">Finding city and state…</p>}
              {locationStatus === "invalid" && <p role="alert" className="field-error">Check this PIN code. No location found.</p>}
              {locationStatus === "manual" && (
                <p role="status" className="text-xs text-warning">PIN lookup unavailable. Enter city and state below.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="owner-city">City</Label>
              <Input id="owner-city" autoComplete="address-level2" required minLength={2} maxLength={100}
                value={draft.city} readOnly={locationStatus !== "manual"} className="read-only:bg-muted"
                onChange={(e) => onChange({ city: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="owner-state">State</Label>
              <Input id="owner-state" autoComplete="address-level1" required minLength={2} maxLength={100}
                value={draft.state} readOnly={locationStatus !== "manual"} className="read-only:bg-muted"
                onChange={(e) => onChange({ state: e.target.value })} />
            </div>
          </fieldset>
          <DialogFooter className="dialog-actions">
            <Button type="button" variant="outline" onClick={onClose} disabled={disabled}>Cancel</Button>
            <Button type="submit" disabled={!canSave}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
