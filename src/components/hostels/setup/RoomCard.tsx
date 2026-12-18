"use client";

import { BedSingle, X, Pencil, Trash2, Loader2 } from "lucide-react";
import { Button } from "../../ui/button";
import { occupancyColor, occupancyLabel } from "./helpers";
import type { Room, DraftRoom } from "./types";

// ─── Live room card (DB-backed) ──────────────────────────────────────────────

export function Beds({ capacity }: { capacity: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span className="sr-only">{capacity} beds</span>
      {Array.from({ length: capacity > 3 ? 1 : capacity }, (_, index) => (
        <BedSingle aria-hidden="true" className="size-4" key={index} />
      ))}
      {capacity > 3 && <span aria-hidden="true">×{capacity}</span>}
    </span>
  );
}

type LiveRoomCardProps = {
  room: Room;
  onEdit: (room: Room) => void;
  onDelete: (roomId: string) => void;
  deleting?: boolean;
};

export function LiveRoomCard({
  room,
  onEdit,
  onDelete,
  deleting,
}: LiveRoomCardProps) {
  const colorClass = occupancyColor(room.capacity);

  return (
    <div
      className={`group relative flex flex-col gap-1 rounded-xl border p-3 transition-shadow hover:shadow-md ${colorClass}`}
    >
      <div className="flex items-start justify-between gap-1">
        <span className="font-bold text-sm leading-tight">{room.room_number}</span>
        <div className="flex items-center gap-0.5 text-muted-foreground">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-6 w-6"
            aria-label={`Edit room ${room.room_number}`}
            onClick={() => onEdit(room)}
          >
            <Pencil className="h-3 w-3" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-6 w-6 text-destructive hover:text-destructive"
            disabled={deleting}
            aria-label={`Delete room ${room.room_number}`}
            onClick={() => onDelete(room.id)}
          >
            {deleting ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Trash2 className="h-3 w-3" />
            )}
          </Button>
        </div>
      </div>
      <span className="text-[11px] leading-none opacity-70">
        <Beds capacity={room.capacity} />
      </span>
      <span className="text-[10px] font-medium uppercase tracking-wide opacity-60">
        {occupancyLabel(room.capacity)}
      </span>
    </div>
  );
}

// ─── Draft room card (pre-save preview) ──────────────────────────────────────

type DraftRoomCardProps = {
  room: DraftRoom;
  onChangeCapacity: (localId: string, capacity: number) => void;
  onRemove: (localId: string) => void;
  capacityOptions: number[];
  disabled?: boolean;
};

export function DraftRoomCard({
  room,
  onChangeCapacity,
  onRemove,
  capacityOptions,
  disabled = false,
}: DraftRoomCardProps) {
  const colorClass = occupancyColor(room.capacity);

  return (
    <div
      className={`group relative flex min-w-[112px] flex-col gap-1 rounded-xl border p-3 ${
        disabled ? "cursor-not-allowed opacity-70" : "cursor-default"
      } ${colorClass}`}
    >
      <div className="flex items-start justify-between gap-1">
        <span className="font-bold text-sm leading-tight">{room.roomNumber}</span>
        <button
          type="button"
          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
          onClick={() => onRemove(room.localId)}
          aria-label="Remove room"
          disabled={disabled}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
      <span className="text-2xl leading-none opacity-70">
        <Beds capacity={room.capacity} />
      </span>

      {/* Occupancy dropdown — always visible */}
      <select
        aria-label={`Room ${room.roomNumber} capacity`}
        value={room.capacity}
        onChange={(e) => onChangeCapacity(room.localId, parseInt(e.target.value))}
        onClick={(e) => e.stopPropagation()}
        disabled={disabled}
        className="mt-1 w-full rounded-lg border border-current/30 bg-transparent px-1.5 py-1 text-xs font-semibold outline-none focus:ring-1 focus:ring-current/40"
      >
        {capacityOptions.map((cap) => (
          <option key={cap} value={cap} className="bg-background text-foreground">
            {cap} bed{cap !== 1 ? "s" : ""}
          </option>
        ))}
      </select>
    </div>
  );
}
