import { BedSingle, Pencil } from "lucide-react";
import { getRoomOccupancyState } from "../../../lib/room-occupancy";
import { countLabel } from "./helpers";
import type { Room } from "./types";

export function RoomCard({ room, onEdit }: { room: Room; onEdit: () => void }) {
  const state = getRoomOccupancyState(room.status, room.occupancy, room.capacity);
  const availability = {
    inactive: "Inactive",
    maintenance: "Maintenance",
    occupied_full: "Full",
    occupied_partial: `${room.occupancy} occupied`,
    vacant: "Vacant",
  }[state];

  return (
    <button type="button" className="plan-room" onClick={onEdit}
      aria-label={`Edit room ${room.room_number}, ${countLabel(room.capacity, "bed")}, ${availability}`}>
      <span className="plan-room-number">{room.room_number}<Pencil aria-hidden="true" /></span>
      <span className="plan-room-detail">
        <span><BedSingle aria-hidden="true" />{room.capacity}</span>
        <span data-status={state}>{availability}</span>
      </span>
    </button>
  );
}
