import { useMemo } from "react";
import { Layers3, Pencil, Plus } from "lucide-react";
import { compareRoomNumbers } from "../../../lib/tenant-directory";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../../ui/accordion";
import { RoomCard } from "./RoomCard";
import { countLabel } from "./helpers";
import type { Floor, Room, SetupAction } from "./types";

type Props = {
  floors: Floor[];
  rooms: Room[];
  expanded: string[];
  onExpand: (value: string[]) => void;
  onAction: (action: SetupAction) => void;
};

export function BuildingBlueprint({ floors, rooms, expanded, onExpand, onAction }: Props) {
  const byFloor = useMemo(() => {
    const groups = new Map(floors.map((floor) => [floor.id, [] as Room[]]));
    for (const room of rooms) groups.get(room.floor_id)?.push(room);
    for (const group of groups.values()) {
      group.sort((a, b) => compareRoomNumbers(a.room_number, b.room_number));
    }
    return groups;
  }, [floors, rooms]);

  return (
    <Accordion type="multiple" className="floor-plan" value={expanded} onValueChange={onExpand}>
      {floors.map((floor) => {
        const items = byFloor.get(floor.id)!;
        const beds = items.reduce((sum, room) => sum + room.capacity, 0);
        return (
          <AccordionItem className="plan-floor" key={floor.id} value={floor.id}>
            <AccordionTrigger className="plan-floor-heading min-w-0 rounded-xl px-3 py-2.5">
              <span className="plan-floor-name"><Layers3 aria-hidden="true" />{floor.name}</span>
              <span className="plan-floor-count">
                {items.length ? `${countLabel(items.length, "room")} · ${countLabel(beds, "bed")}` : "No rooms"}
              </span>
            </AccordionTrigger>
            <AccordionContent className="pb-0">
              {items.length > 0 && (
                <div className="plan-room-grid">
                  {items.map((room) => (
                    <RoomCard key={room.id} room={room} onEdit={() => onAction({ type: "edit-room", room, floor })} />
                  ))}
                </div>
              )}
              <div className="property-actions" role="group" aria-label={`Actions for ${floor.name}`}>
                <button type="button" aria-label={`Edit floor: ${floor.name}`} onClick={() => onAction({ type: "edit-floor", floor })}>
                  <Pencil aria-hidden="true" /> Edit floor
                </button>
                <button type="button" onClick={() => onAction({ type: "add-rooms", floor })}
                  aria-label={`Add rooms to ${floor.name}`}>
                  <Plus aria-hidden="true" /> Add rooms
                </button>
              </div>
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}
