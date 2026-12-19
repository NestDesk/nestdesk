"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ArrowLeft, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { ActivatePropertyButton } from "./ActivatePropertyButton";
import { PropertyCardInvite } from "./PropertyCardInvite";
import { BuildingBlueprint } from "./setup/BuildingBlueprint";
import { FloorBuilder } from "./setup/FloorBuilder";
import { FloorRoomGenerator } from "./setup/FloorRoomGenerator";
import { PlanEditor } from "./setup/PlanEditor";
import { countLabel } from "./setup/helpers";
import type { Floor, Room, SetupAction } from "./setup/types";
import "./properties.css";

type Props = {
  hostelId: string;
  propertyName: string;
  isPhoneVerified: boolean;
  isActive: boolean;
  tenantJoinToken?: string | null;
  propertyCode?: string | null;
  floors: Floor[];
  rooms: Room[];
};

const titles: Record<SetupAction["type"], string> = {
  "add-floors": "Add floors",
  "add-rooms": "Add rooms",
  "edit-floor": "Edit floor",
  "edit-room": "Edit room",
};

export function PropertySetupManager({
  hostelId, propertyName, isPhoneVerified, isActive, tenantJoinToken, propertyCode, floors, rooms,
}: Props) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [partiallySaved, setPartiallySaved] = useState(false);
  const [action, setAction] = useState<SetupAction | null>(null);
  const [expanded, setExpanded] = useState(() => {
    const populated = new Set(rooms.map((room) => room.floor_id));
    const empty = floors.find((floor) => !populated.has(floor.id));
    const first = isActive ? floors[0] : empty ?? floors[0];
    return first ? [first.id] : [];
  });
  const busy = saving || refreshing;
  const ready = floors.length > 0 && rooms.length > 0;
  const totalBeds = rooms.reduce((count, room) => count + room.capacity, 0);

  useEffect(() => {
    if (!dirty && !saving) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);

  function refreshPlan() {
    setPartiallySaved(false);
    setDirty(false);
    startTransition(() => router.refresh());
  }

  function close() {
    if (busy) return;
    setAction(null);
    setDirty(false);
    if (partiallySaved) refreshPlan();
  }

  function floorsSaved(added: Floor[]) {
    const first = added[0];
    setExpanded([first.id]);
    setAction({ type: "add-rooms", floor: first });
    refreshPlan();
    toast.success(`${countLabel(added.length, "floor")} added.`);
  }

  function afterEdit(message: string, deactivated: boolean) {
    setAction(null);
    if (deactivated) window.dispatchEvent(new CustomEvent("hostel-status-changed"));
    refreshPlan();
    toast.success(message);
  }

  const floorBuilder = (
    <FloorBuilder hostelId={hostelId} floors={floors} busy={busy} onBusy={setSaving}
      onSaved={floorsSaved} onPartialSave={() => setPartiallySaved(true)} onCancel={floors.length ? close : undefined} />
  );

  return (
    <div id="floors-section" className="property-setup" onChangeCapture={() => setDirty(true)}>
      <header className="setup-header">
        <Link href="/hostels" className="setup-return" aria-label="Back to My Properties" title="My Properties">
          <ArrowLeft aria-hidden="true" />
        </Link>
        <div className="setup-title">
          <h2>{propertyName}</h2>
          {isActive && <span data-active="true" className="property-state">Active</span>}
        </div>
        {refreshing && <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-label="Updating floor plan" />}
        {isActive && tenantJoinToken && (
          <PropertyCardInvite joinToken={tenantJoinToken} propertyName={propertyName} propertyCode={propertyCode ?? undefined} />
        )}
        {!isActive && ready && <ActivatePropertyButton hostelId={hostelId} verified={isPhoneVerified} />}
      </header>

      {!floors.length ? (
        <section className="first-floors">{floorBuilder}</section>
      ) : (
        <div className="plan-workbench" aria-busy={refreshing} inert={refreshing}>
          <div className="plan-heading">
            <h3>{floors.length === 1 ? "Floor plan" : (
              <>{countLabel(floors.length, "floor")} <span>· {countLabel(rooms.length, "room")} · {countLabel(totalBeds, "bed")}</span></>
            )}</h3>
            <Button type="button" variant="outline" size="sm" onClick={() => setAction({ type: "add-floors" })}>
              <Plus aria-hidden="true" />Add floor
            </Button>
          </div>
          <BuildingBlueprint floors={floors} rooms={rooms} expanded={expanded} onExpand={setExpanded} onAction={setAction} />
        </div>
      )}

      <Dialog open={!!action} onOpenChange={(open) => { if (!open) close(); }}>
        <DialogContent className="setup-dialog grid-cols-[minmax(0,1fr)]"
          onPointerDownOutside={(event) => { if (dirty || busy) event.preventDefault(); }}>
          {action && (
            <DialogHeader>
              <DialogTitle>{titles[action.type]}</DialogTitle>
              {(action.type === "add-rooms" || action.type === "edit-room") && (
                <DialogDescription className="break-words">{action.floor.name}</DialogDescription>
              )}
            </DialogHeader>
          )}
          {action?.type === "add-floors" ? floorBuilder : action?.type === "add-rooms" ? (
            <FloorRoomGenerator
              key={action.floor.id}
              hostelId={hostelId}
              floor={action.floor}
              floors={floors}
              rooms={rooms}
              busy={busy}
              onBusy={setSaving}
              onCancel={close}
              onSaved={() => {
                setAction(null);
                refreshPlan();
              }}
            />
          ) : action && (
            <PlanEditor action={action} hostelId={hostelId} floors={floors} rooms={rooms} active={isActive}
              busy={busy} onBusy={setSaving} onSaved={afterEdit} onCancel={close} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
