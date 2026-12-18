import { useState, type FormEvent } from "react";
import { Check, Loader2, Minus, Plus, X } from "lucide-react";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { BuildingMark } from "./BuildingMark";
import { autoFloorName, countLabel, saveSetupChange } from "./helpers";
import type { Floor } from "./types";

type Props = {
  hostelId: string;
  floors: Floor[];
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onSaved: (added: Floor[]) => void;
  onPartialSave: () => void;
  onCancel?: () => void;
};

export function FloorBuilder({ hostelId, floors, busy, onBusy, onSaved, onPartialSave, onCancel }: Props) {
  const existing = new Set(floors.map((floor) => floor.name.trim().toLowerCase()));
  function suggest(names: string[]) {
    const used = new Set([...existing, ...names.map((name) => name.trim().toLowerCase())]);
    let index = floors.filter((floor) => !/basement/i.test(floor.name)).length + names.length;
    while (used.has(autoFloorName(index).toLowerCase())) index++;
    return autoFloorName(index);
  }

  const [names, setNames] = useState(() => [suggest([])]);
  const [basement, setBasement] = useState<string | null>(null);
  const [created, setCreated] = useState<Floor[]>([]);
  const [error, setError] = useState("");
  const list = [...(basement !== null ? [basement] : []), ...names];
  const keys = list.map((name) => name.trim().toLowerCase());
  const duplicate = keys.some((key, i) => key && (existing.has(key) || keys.indexOf(key) !== i));
  const invalid = keys.includes("") || duplicate;
  const firstSetup = floors.length === 0;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || invalid) return;
    onBusy(true);
    setError("");
    // Each floor is saved individually. A retry must not submit successful floors twice.
    const added = [...created];
    try {
      for (const name of list.slice(added.length)) {
        const result = await saveSetupChange<{ floor: Floor }>(
          `/api/hostels/${hostelId}/floors`, "POST", { name: name.trim() },
        );
        added.push(result.floor);
        setCreated([...added]);
      }
      onSaved(added);
    } catch (err) {
      if (added.length > 0) onPartialSave();
      setError(err instanceof Error ? err.message : "Could not save floors.");
    } finally {
      onBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="floor-builder">
      {firstSetup && (
        <div className="builder-intro">
          <BuildingMark floors={list.length} />
          <div>
            <h3>Start with your floors</h3>
            <p>Count the ground floor. You can rename each floor below.</p>
          </div>
        </div>
      )}
      <fieldset disabled={busy} className="min-w-0">
        <div className="floor-options">
          <div className="floor-stepper">
            <button type="button" disabled={names.length <= 1 || !!created.length}
              onClick={() => setNames(names.slice(0, -1))} aria-label="Remove last floor"><Minus /></button>
            <output aria-live="polite">{countLabel(names.length, "floor")}</output>
            <button type="button" disabled={names.length >= 20 || !!created.length}
              onClick={() => setNames([...names, suggest(names)])} aria-label="Add another floor"><Plus /></button>
          </div>
          {!existing.has("basement") && (
            <label className="inline-flex min-h-9 items-center gap-2 text-[13px] font-medium">
              <input type="checkbox" className="size-4" checked={basement !== null} disabled={!!created.length}
                onChange={(event) => setBasement(event.target.checked ? "Basement" : null)} />
              Add basement
            </label>
          )}
        </div>
        <div className="floor-names">
          {list.map((name, index) => {
            const position = index - Number(basement !== null);
            const saved = index < created.length;
            const key = keys[index];
            const conflict = existing.has(key) || keys.indexOf(key) !== keys.lastIndexOf(key);
            return (
              <div className="floor-name" key={position}>
                <Input
                  aria-label={position < 0 ? "Basement name" : `Floor name ${position + 1}`}
                  value={name}
                  disabled={saved}
                  maxLength={100}
                  required
                  autoComplete="off"
                  aria-invalid={!key || conflict}
                  onChange={(event) => {
                    setError("");
                    if (position < 0) setBasement(event.target.value);
                    else setNames(names.map((n, i) => i === position ? event.target.value : n));
                  }}
                />
                {saved ? <Check aria-label="Saved" className="size-4 text-success" /> : !created.length && (position < 0 || names.length > 1) && (
                  <button type="button" aria-label={`Remove ${name || "floor"}`} onClick={() => {
                    if (position < 0) setBasement(null);
                    else setNames(names.filter((_, i) => i !== position));
                  }}>
                    <X />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>
      {(invalid || error) && (
        <p role="alert" className="field-error">
          {duplicate ? "Each floor needs a unique name." : invalid ? "Enter a name for each floor." : error}
        </p>
      )}
      <div className="plan-footer">
        {!!created.length && !busy ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onSaved(created)}>Keep saved floors</Button>
        ) : onCancel && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onCancel}>Cancel</Button>}
        <Button type="submit" size="sm" disabled={busy || invalid}>
          {busy && <Loader2 className="animate-spin" />}
          {busy ? "Saving…" : firstSetup ? "Save floors & add rooms" : `Add ${countLabel(list.length - created.length, "floor")}`}
        </Button>
      </div>
    </form>
  );
}
