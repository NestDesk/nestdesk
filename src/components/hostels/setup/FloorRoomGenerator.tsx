import { useState, type FormEvent } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../../ui/accordion";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { autoPrefix, CAPACITIES, countLabel, roomKey, saveSetupChange } from "./helpers";
import type { Floor, Room } from "./types";

type Props = {
  hostelId: string;
  floor: Floor;
  floors: Floor[];
  rooms: Room[];
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onSaved: () => void;
  onCancel: () => void;
};

function numberFor(prefix: string, index: number) {
  return prefix ? prefix + String(index).padStart(2, "0") : String(index);
}

function initialRange(floor: Floor, floors: Floor[], rooms: Room[]) {
  const prefix = autoPrefix(floor, floors);
  const numbers = rooms.filter((room) => room.floor_id === floor.id)
    .map((room) => roomKey(room.room_number))
    .filter((number) => number.startsWith(prefix))
    .map((number) => Number(number.slice(prefix.length)))
    .filter((n) => Number.isInteger(n) && n > 0 && n <= 200);
  const first = Math.min(200, Math.max(0, ...numbers) + 1);
  return { prefix, start: String(first), end: String(Math.min(200, first + 7)) };
}

export function FloorRoomGenerator({ hostelId, floor, floors, rooms, busy, onBusy, onSaved, onCancel }: Props) {
  const [range, setRange] = useState(() => initialRange(floor, floors, rooms));
  const [capacity, setCapacity] = useState(1);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [excluded, setExcluded] = useState<string[]>([]);
  const [error, setError] = useState("");
  const first = Number(range.start);
  const last = Number(range.end);
  const valid = Number.isInteger(first) && Number.isInteger(last) && first >= 1 && last <= 200 && first <= last;
  const existing = new Set(rooms.map((room) => roomKey(room.room_number)));
  const preview = Array.from({ length: valid ? last - first + 1 : 0 }, (_, index) => {
    const roomNumber = numberFor(range.prefix, first + index);
    return { roomNumber, capacity: overrides[roomNumber] ?? capacity, floorId: floor.id };
  });
  const duplicates = preview.filter(({ roomNumber }) => existing.has(roomNumber));
  const pending = preview.filter(({ roomNumber }) => !existing.has(roomNumber) && !excluded.includes(roomNumber));
  const beds = pending.reduce((total, room) => total + room.capacity, 0);

  function resetOverrides() {
    setOverrides({});
    setExcluded([]);
    setError("");
  }

  function updateRange(field: keyof typeof range, value: string) {
    setRange({ ...range, [field]: value });
    setError("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!pending.length || busy) return;
    onBusy(true);
    setError("");
    try {
      const result = await saveSetupChange<{ inserted: number; skipped: number }>(
        `/api/hostels/${hostelId}/rooms/bulk`, "POST", { rooms: pending },
      );
      if (result.inserted) toast.success(`${countLabel(result.inserted, "room")} added to ${floor.name}.`);
      if (result.skipped) toast.info(`${countLabel(result.skipped, "room")} already existed.`);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add rooms.");
    } finally {
      onBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="room-generator">
      <fieldset disabled={busy} className="grid min-w-0 gap-4">
        <div className="grid grid-cols-3 gap-2">
          <label>Prefix
            <Input maxLength={4} value={range.prefix} placeholder="None" autoComplete="off"
              onChange={(e) => updateRange("prefix", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
          </label>
          <label>From
            <Input type="number" min={1} max={200} required value={range.start}
              onChange={(e) => updateRange("start", e.target.value)} />
          </label>
          <label>To
            <Input type="number" min={first || 1} max={200} required value={range.end}
              onChange={(e) => updateRange("end", e.target.value)} />
          </label>
        </div>
        <fieldset className="bed-choice">
          <legend>Beds per room</legend>
          <div>
            {CAPACITIES.map((n) => (
              <label key={n}>
                <input type="radio" name="beds" className="sr-only" value={n}
                  checked={n === capacity} onChange={() => setCapacity(n)} />
                <span>{n}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {valid ? (
          <Accordion type="single" collapsible>
            <AccordionItem value="rooms" className="rounded-xl border">
              <AccordionTrigger className="gap-2 rounded-xl px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {preview[0].roomNumber}{preview.length > 1 && ` – ${preview[preview.length - 1].roomNumber}`}
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">{countLabel(beds, "bed")}</span>
                </span>
                <span className="ml-auto text-xs text-primary">Customize</span>
              </AccordionTrigger>
              <AccordionContent className="pb-0">
                <div className="draft-rooms">
                  {preview.map(({ roomNumber, capacity: count }) => {
                    const exists = existing.has(roomNumber);
                    const include = !excluded.includes(roomNumber);
                    return (
                      <div key={roomNumber}>
                        <label>
                          <input type="checkbox" className="size-4" disabled={exists}
                            checked={!exists && include}
                            onChange={() => setExcluded(include ? [...excluded, roomNumber] : excluded.filter((n) => n !== roomNumber))} />
                          {roomNumber}
                        </label>
                        {exists ? <span className="text-xs text-muted-foreground">Already exists</span> : (
                          <select aria-label={`Beds in room ${roomNumber}`} value={count} disabled={!include}
                            onChange={(e) => setOverrides({ ...overrides, [roomNumber]: Number(e.target.value) })}>
                            {CAPACITIES.map((n) => <option key={n} value={n}>{countLabel(n, "bed")}</option>)}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>
                {(excluded.length > 0 || Object.keys(overrides).length > 0) && (
                  <Button type="button" size="sm" variant="ghost" className="m-1" onClick={resetOverrides}>
                    <RotateCcw /> Reset changes
                  </Button>
                )}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        ) : <p role="alert" className="field-error">Enter a range from 1 to 200, with the lower number first.</p>}
        {duplicates.length > 0 && (
          <p role="status" className="text-xs text-warning">
            {duplicates.length === preview.length ? "These rooms already exist. Change the prefix or range." :
              `${countLabel(duplicates.length, "existing room")} will be skipped.`}
          </p>
        )}
        {error && <p role="alert" className="field-error">{error}</p>}
      </fieldset>
      <div className="plan-footer">
        <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" disabled={!pending.length || busy}>
          {busy && <Loader2 className="animate-spin" />}
          {busy ? "Saving…" : `Add ${countLabel(pending.length, "room")}`}
        </Button>
      </div>
    </form>
  );
}
