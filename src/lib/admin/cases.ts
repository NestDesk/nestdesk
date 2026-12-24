import type { AdminRole } from "./permissions";

export const caseStatuses = ["open", "in_progress", "waiting", "resolved"] as const;
export const priorities = ["urgent", "normal", "low"] as const;
export const teams = ["support", "finance", "operations"] as const;

export function caseTeams(role: AdminRole): string[] {
  if (role === "administrator") return [...teams];
  if (role === "support") return ["support", "operations"];
  if (role === "finance") return ["finance"];
  return [];
}

export const caseFields =
  "id, title, status, team, priority, assigned_to, owner_id, tenant_id, order_id, created_at, updated_at, due_at";

export function casePageLink(id: string) {
  return "/admin/inbox?case=" + encodeURIComponent(id);
}
