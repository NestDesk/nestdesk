import type { Floor, Room } from "./types";

export const CAPACITIES = [1, 2, 3, 4, 5, 6];

export function autoFloorName(index: number): string {
  if (index < 0) return "Basement";
  if (index === 0) return "Ground Floor";
  if (index === 1) return "First Floor";
  if (index === 2) return "Second Floor";
  if (index === 3) return "Third Floor";
  return `${index}th Floor`;
}

export function autoPrefix(floor: Floor, floors: Floor[]) {
  if (/basement/i.test(floor.name)) return "B";
  if (/ground/i.test(floor.name)) return "G";
  const number = floor.name.match(/\d+/);
  if (number) return number[0].slice(0, 4);
  const aboveGround = floors.filter((item) => !/basement/i.test(item.name));
  // The add-rooms dialog can open just before the refreshed server props arrive.
  const position = aboveGround.findIndex((item) => item.id === floor.id);
  const index = position < 0 ? aboveGround.length : position;
  return index > 0 ? String(index) : "G";
}

export function roomKey(value: string) {
  return value.toUpperCase().replace(/\s+/g, "");
}

export function isOccupied(room: Room) {
  return room.occupancy > 0 || room.status === "occupied" || room.status === "occupied_partial";
}

export function countLabel(count: number, unit: string) {
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

export async function saveSetupChange<T>(path: string, method: "POST" | "PATCH" | "DELETE", body?: object): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.error ?? "Could not save changes. Please try again.");
  }
  return result as T;
}
