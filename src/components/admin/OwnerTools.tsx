"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Tag } from "lucide-react";
import { toast } from "sonner";
import { PropertyOccupancyAccordion, type OccupancyProperty } from "../occupancy/PropertyOccupancyAccordion";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { AdminInfo } from "./AdminInfo";

type Plan = { id: string; name: string; is_active: boolean };

export function OwnerTools({ id, name, canOffer }: { id: string; name: string; canOffer: boolean }) {
  const router = useRouter();
  const [tool, setTool] = useState<"rooms" | "plan" | null>(null);
  const [properties, setProperties] = useState<OccupancyProperty[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selected, setSelected] = useState("");
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!tool) return;
    const controller = new AbortController();
    const path = tool === "rooms" ? "/api/admin/owners/" + id + "/occupancy" : "/api/admin/planner/plans";
    async function load() {
      try {
        const response = await fetch(path, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (tool === "rooms") setProperties(data.properties);
        else setPlans(data.plans.filter((p: Plan) => p.is_active));
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [id, tool]);

  function open(next: "rooms" | "plan") {
    setLoading(true);
    setSelected("");
    setFailed(false);
    setTool(next);
  }

  async function offer() {
    if (!selected || pending) return;
    setPending(true);
    try {
      const response = await fetch("/api/admin/owners/" + id + "/assign-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customPlanId: selected }),
      });
      if (!response.ok) {
        const result = await response.json();
        toast.error(result.error || "Could not offer the plan.");
        return;
      }
      toast.success("Custom plan offered. Active access has not changed.");
      setTool(null);
      router.refresh();
    } catch {
      toast.error("Could not confirm the offer. Check the current assignment before retrying.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => open("rooms")}>
        <Building2 />
        Room map
      </Button>
      {canOffer && (
        <Button size="sm" variant="outline" onClick={() => open("plan")}>
          <Tag />
          Offer plan
        </Button>
      )}
      <Dialog
        open={!!tool}
        onOpenChange={(value) => {
          if (!value && !pending) setTool(null);
        }}
      >
        <DialogContent className={tool === "rooms" ? "max-h-[90dvh] max-w-6xl" : "max-w-md"}>
          <DialogHeader>
            <DialogTitle>{tool === "rooms" ? "Room map" : "Offer a custom plan"}</DialogTitle>
            <DialogDescription>
              {tool === "rooms"
                ? name +
                  " · Active assignments only. Bed totals exclude inactive properties and blocked rooms."
                : "This replaces the existing offer for " +
                  name +
                  ". The owner must still activate it. No money will be collected now."}
            </DialogDescription>
          </DialogHeader>
          {loading ? (
            <p role="status">Loading…</p>
          ) : failed ? (
            <p role="alert" className="text-destructive">
              Unavailable. Close and reopen to retry.
            </p>
          ) : tool === "rooms" ? (
            properties.length ? (
              <PropertyOccupancyAccordion properties={properties} />
            ) : (
              <p>No properties yet.</p>
            )
          ) : plans.length ? (
            <>
              <div>
                <label htmlFor="offer-plan" className="text-sm font-medium">
                  Custom plan
                </label>
                <AdminInfo
                  label="Custom plan"
                  text="Only active institution plans are available. Confirm the correct owner and plan before replacing an offer."
                />
                <select
                  id="offer-plan"
                  className="mt-1 h-11 w-full rounded-lg border bg-card px-3"
                  value={selected}
                  onChange={(event) => setSelected(event.target.value)}
                  disabled={pending}
                >
                  <option value="">Choose an offer</option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setTool(null)} disabled={pending}>
                  Cancel
                </Button>
                <Button onClick={offer} disabled={!selected || pending}>
                  {pending ? "Saving…" : "Confirm offer"}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <p>No active custom plans are available.</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
