"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Loader2, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";

export function ActivatePropertyButton({ hostelId, verified }: { hostelId: string; verified: boolean }) {
  const [activating, setActivating] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const router = useRouter();

  async function activate() {
    if (activating || refreshing || !verified) return;
    setActivating(true);
    try {
      const response = await fetch(`/api/hostels/${hostelId}/activate`, { method: "POST" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(payload.error ?? "Could not activate property.");
        return;
      }
      toast.success(payload.message ?? "Property activated.");
      window.dispatchEvent(new CustomEvent("hostel-status-changed"));
      startTransition(() => router.refresh());
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setActivating(false);
    }
  }

  if (!verified) {
    return (
      <Button asChild variant="outline" size="sm">
        <Link href="/profile" title="Verify your phone number to activate this property">
          <Phone aria-hidden="true" /> Verify to activate
        </Link>
      </Button>
    );
  }

  return (
    <Button type="button" size="sm" onClick={activate} disabled={activating || refreshing}>
      {activating || refreshing ? <Loader2 aria-hidden="true" className="animate-spin" /> : <CircleCheck aria-hidden="true" />}
      {activating || refreshing ? "Activating…" : "Activate"}
    </Button>
  );
}
