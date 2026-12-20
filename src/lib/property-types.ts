// Shared labels for the `hostels.property_type` enum, used across join/register/dashboard UI.
export const PROPERTY_TYPE_LABELS: Record<string, string> = {
  pg: "PG / Paying Guest",
  hostel: "Hostel",
  coliving: "Co-living Space",
  rental: "Rental Property",
};

export function formatPropertyAddress(property: {
  address: string; city: string; state: string; pincode: string;
}) {
  const parts = [property.address, property.city, property.state, property.pincode]
    .filter(Boolean).flatMap((line) => line.split(",")).map((part) => part.trim()).filter(Boolean);
  const keys = parts.map((part) => part.toLowerCase());
  return parts.filter((_, index) => keys.indexOf(keys[index]) === index).join(", ");
}
