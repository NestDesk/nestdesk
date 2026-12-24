export const ADMIN_ROLES = ["administrator", "support", "finance", "sales", "auditor"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

const routeScopes = {
  owners: "customers",
  tenants: "customers",
  properties: "customers",
  subscriptions: "billing",
  credits: "credits",
  planner: "plans",
  payments: "operations",
  notices: "operations",
  maintenance: "operations",
  health: "operations",
  growth: "leads",
  leads: "leads",
  audit: "audit",
  access: "access",
  "view-as": "viewAs",
  inbox: "inbox",
} as const;

export type AdminPermission = "overview" | (typeof routeScopes)[keyof typeof routeScopes];

export const ADMIN_PERMISSIONS: Record<AdminRole, readonly AdminPermission[]> = {
  administrator: [
    "overview",
    "customers",
    "billing",
    "credits",
    "plans",
    "leads",
    "operations",
    "audit",
    "access",
    "viewAs",
    "inbox",
  ],
  support: ["overview", "customers", "operations", "inbox", "viewAs"],
  finance: ["overview", "billing", "credits", "plans", "inbox"],
  sales: ["overview", "leads"],
  auditor: ["overview", "audit"],
};

export function canAdmin(role: AdminRole, permission: AdminPermission) {
  return ADMIN_PERMISSIONS[role].includes(permission);
}

// Supabase emits both legacy "totp" and current "mfa/totp" method names.
// A string-only AMR cannot prove when the factor was checked.
export function hasRecentStaffFactor(
  amr: readonly (string | { method: string; timestamp: number })[] | undefined,
  now: number,
) {
  return (
    amr?.some(
      (entry) =>
        typeof entry !== "string" &&
        (entry.method === "totp" || entry.method === "mfa/totp") &&
        now - entry.timestamp >= -30 &&
        now - entry.timestamp <= 120,
    ) ?? false
  );
}

// Unknown modules fail closed. API and page handlers authorize separately.
export function permissionForAdminPath(pathname: string): AdminPermission | null {
  const parts = pathname.split(/[?#]/)[0].split("/").filter(Boolean);
  if (parts[0] !== "admin") return null;
  if (parts.length === 1) return "overview";
  const moduleName = parts[1];
  return Object.prototype.hasOwnProperty.call(routeScopes, moduleName)
    ? routeScopes[moduleName as keyof typeof routeScopes]
    : null;
}
