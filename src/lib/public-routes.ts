// Only include pages intended for anonymous visitors and search results.
// The proxy grants public access to these exact paths, not their descendants.
export const PUBLIC_PAGE_PATHS = [
  "/",
  "/pricing",
  "/hostel-management-software",
  "/coliving-management-software",
  "/features/rent-tracking",
  "/features/whatsapp-rent-reminders",
  "/features/tenant-management",
  "/features/room-occupancy",
  "/features/food-mess-management",
  "/help",
  "/privacy",
  "/terms",
  "/cookies",
  "/refund",
] as const;

export type PublicPagePath = (typeof PUBLIC_PAGE_PATHS)[number];
