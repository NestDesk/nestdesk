import { useState, type FormEvent } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { CAPACITIES, countLabel, isOccupied, roomKey, saveSetupChange } from "./helpers";
import type { Floor, Room, SetupAction } from "./types";

type Props = {
  action: Extract<SetupAction, { type: "edit-room" | "edit-floor" }>;
  hostelId: string;
  floors: Floor[];
  rooms: Room[];
  active: boolean;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onSaved: (message: string, deactivated: boolean) => void;
  onCancel: () => void;
};

export function PlanEditor({ action, hostelId, floors, rooms, active, busy, onBusy, onSaved, onCancel }: Props) {
  const { floor } = action;
  const room = action.type === "edit-room" ? action.room : null;
  const [value, setValue] = useState(room?.room_number ?? floor.name);
  const [capacity, setCapacity] = useState(room?.capacity ?? 1);
  const [status, setStatus] = useState<Room["status"]>(room?.status ?? "vacant");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const path = `/api/hostels/${hostelId}/${room ? "rooms/" + room.id : "floors/" + floor.id}`;
  const label = room ? `room ${room.room_number}` : floor.name;
  const name = room ? roomKey(value) : value.trim();
  const duplicate = room
    ? rooms.some((other) => other.id !== room.id && roomKey(other.room_number) === name)
    : floors.some((other) => other.id !== floor.id && other.name.trim().toLowerCase() === name.toLowerCase());
  const blocked = room && isOccupied(room);
  const affected = rooms.filter((item) => item.floor_id === floor.id);
  const occupants = affected.reduce((sum, item) => sum + item.occupancy, 0);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || (confirming && blocked) || (!confirming && (!name || duplicate))) return;
    onBusy(true);
    setError("");
    try {
      if (confirming) {
        const result = await saveSetupChange<{ deactivated?: boolean }>(path, "DELETE");
        onSaved(result.deactivated && active ? "Floor deleted and property deactivated." : room ? "Room deleted." : "Floor deleted.", !!result.deactivated);
      } else {
        const body = room ? { floorId: floor.id, roomNumber: name, capacity, status } : { name };
        await saveSetupChange(path, "PATCH", body);
        onSaved(room ? "Room updated." : "Floor renamed.", false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      onBusy(false);
    }
  }

  if (confirming) {
    return (
      <form onSubmit={submit} className="plan-editor">
        <div role="alert" className="space-y-2 text-sm">
          <p className="font-semibold">Delete {label}{!room && affected.length > 0 && ` and its ${countLabel(affected.length, "room")}`}?</p>
          {!room && occupants > 0 && <p className="text-warning">{countLabel(occupants, "tenant")} assigned to this floor.</p>}
          {!room && floors.length === 1 && active && <p>This is the last floor. The property will be deactivated.</p>}
          <p className="text-muted-foreground">This action cannot be undone.</p>
        </div>
        {error && <p role="alert" className="field-error">{error}</p>}
        <div className="plan-footer">
          <Button type="button" variant="outline" size="sm" disabled={busy} autoFocus
            onClick={() => { setConfirming(false); setError(""); }}>Cancel</Button>
          <Button type="submit" variant="destructive" size="sm" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Delete {room ? "room" : "floor"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="plan-editor">
      <fieldset disabled={busy} className="grid gap-3">
        <label>{room ? "Room number" : "Floor name"}
          <Input value={value} required maxLength={room ? 40 : 100} autoComplete="off" aria-invalid={duplicate}
            onChange={(e) => { setValue(e.target.value); setError(""); }} />
        </label>
        {duplicate && <p role="alert" className="field-error">This {room ? "room number" : "floor name"} is already in use.</p>}
        {room && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label>Beds
                <select value={capacity} onChange={(e) => setCapacity(Number(e.target.value))}>
                  {CAPACITIES.map((n) => <option key={n} disabled={n < room.occupancy} value={n}>{n}</option>)}
                </select>
              </label>
              {room.occupancy > 0 ? (
                <label>Occupied beds<Input readOnly value={`${room.occupancy} of ${capacity}`} /></label>
              ) : (
                <label>Status
                  <select value={status} onChange={(e) => setStatus(e.target.value as Room["status"])}>
                    <option value="vacant">Vacant</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="inactive">Inactive</option>
                    {room.status === "occupied" && <option value="occupied">Occupied</option>}
                    {room.status === "occupied_partial" && <option value="occupied_partial">Partly occupied</option>}
                  </select>
                </label>
              )}
            </div>
            {blocked && (
              <p className="text-xs text-muted-foreground">
                {room.occupancy > 0
                  ? "Move tenants before changing status or deleting this room."
                  : "Change the occupied status before deleting this room."}
              </p>
            )}
          </>
        )}
        {error && <p role="alert" className="field-error">{error}</p>}
      </fieldset>
      <div className="plan-footer">
        <Button type="button" size="icon" variant="ghost" aria-label={`Delete ${label}`}
          className="mr-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={busy || !!blocked} onClick={() => { setConfirming(true); setError(""); }}>
          <Trash2 aria-hidden="true" />
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" disabled={busy || duplicate || !name}>
          {busy && <Loader2 className="animate-spin" />}Save changes
        </Button>
      </div>
    </form>
  );
}
