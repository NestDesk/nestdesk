// Assignments determine occupancy; maintenance and inactive rooms take precedence.
export function getRoomOccupancyState(status: string, activeCount: number, capacity: number) {
  if (status === "inactive") return "inactive";
  if (status === "maintenance") return "maintenance";
  if (activeCount <= 0) return "vacant";
  if (activeCount >= capacity) return "occupied_full";
  return "occupied_partial";
}
