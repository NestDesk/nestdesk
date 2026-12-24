import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toIndianDateString, formatDateInIndia } from "../date";
import { getCurrentOwnerSubscription } from "../subscription-plans";
import { getEffectivePlan } from "../subscriptions";
import { stayBalances, maintenanceMonth } from "../tenant-stay";
import { caseTeams } from "./cases";
import { loadInventory } from "./inventory";
import type { AdminRole } from "./permissions";

export const targetSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("owner"), id: z.string().uuid(), property: z.string().uuid() }),
  z.object({ role: z.literal("tenant"), id: z.string().uuid() }),
]);
export type PreviewTarget = z.infer<typeof targetSchema>;

export async function resolvePreviewScope(admin: SupabaseClient, target: PreviewTarget) {
  const owner =
    target.role === "owner"
      ? (
          await admin
            .from("owners")
            .select("id, user_id, full_name, onboarding_completed")
            .eq("id", target.id)
            .maybeSingle()
        ).data
      : null;
  const tenant =
    target.role === "tenant"
      ? (
          await admin
            .from("tenants")
            .select(
              "id, owner_id, auth_user_id, hostel_id, status, full_name, room_id, phone_verified, join_date, rent_start_date, agreed_rent_amount, move_out_date",
            )
            .eq("id", target.id)
            .eq("status", "active")
            .is("deleted_at", null)
            .maybeSingle()
        ).data
      : null;
  const identity = owner?.user_id ?? tenant?.auth_user_id;
  const ownerId = owner?.id ?? tenant?.owner_id;
  const propertyId = target.role === "owner" ? target.property : tenant?.hostel_id;
  if (!identity || !ownerId || !propertyId || (owner && !owner.onboarding_completed)) return null;
  const { data: property } = await admin
    .from("hostels")
    .select("id, owner_id, name, is_active")
    .eq("owner_id", ownerId)
    .eq("id", propertyId)
    .maybeSingle();
  if (!property) return null;
  return { target, identity, property, owner, tenant, name: owner?.full_name ?? tenant?.full_name };
}

type Scope = NonNullable<Awaited<ReturnType<typeof resolvePreviewScope>>>;

export function eligibleCases(admin: SupabaseClient, scope: Scope, userId: string, role: AdminRole) {
  let query = admin
    .from("admin_cases")
    .select("id, title, team")
    .in("team", caseTeams(role))
    .in("status", ["open", "in_progress", "waiting"]);
  if (role !== "administrator") query = query.eq("assigned_to", userId);
  if (scope.target.role === "owner") {
    query = query.eq("owner_id", scope.target.id).is("tenant_id", null);
  } else {
    query = query.eq("tenant_id", scope.target.id).is("owner_id", null);
  }
  return query.order("updated_at", { ascending: false });
}

export type PreviewSnapshot = {
  name: string;
  property: string;
  facts: [string, string][];
  receipts?: { date: string; amount: string; period: string; status: string }[];
};

function currency(value?: number | null) {
  return value == null
    ? "Not available"
    : value.toLocaleString("en-IN", { style: "currency", currency: "INR" });
}

// An allowlisted server projection, never a customer login. Read no documents,
// contacts, freeform notes, other properties or unrelated resident payments.
export async function previewSnapshot(admin: SupabaseClient, scope: Scope): Promise<PreviewSnapshot> {
  const { name, property, tenant, owner } = scope;
  if (owner) {
    const [term, inventory] = await Promise.all([
      getCurrentOwnerSubscription(admin, owner.id),
      loadInventory(admin, [property]),
    ]);
    const counts = inventory.get(property.id);
    if (term.error || !counts) throw new Error("Could not read property");
    const plan = getEffectivePlan(term.data);
    return {
      name,
      property: property.name,
      facts: [
        ["Current access", plan],
        ["Term ends", plan === "free" || !term.data?.ends_at ? "—" : formatDateInIndia(term.data.ends_at)],
        ["Property status", property.is_active ? "Active" : "Inactive"],
        ["Rooms", String(counts.rooms)],
        ["Occupied / sellable beds", counts.occupied + " / " + counts.beds],
        ["Active stays", String(counts.activeStays)],
      ],
    };
  }
  if (!tenant) throw new Error("Stay not found");
  const today = toIndianDateString();
  const { monthStart, monthEnd } = maintenanceMonth(today);
  const receipts = () =>
    admin
      .from("payments")
      .select("id, billing_start, billing_end, paid_on, amount, status")
      .eq("tenant_id", tenant.id)
      .eq("hostel_id", property.id);
  const [room, history, paid, requests] = await Promise.all([
    tenant.room_id
      ? admin
          .from("rooms")
          .select("room_number")
          .eq("id", tenant.room_id)
          .eq("hostel_id", property.id)
          .is("deleted_at", null)
          .maybeSingle()
      : null,
    receipts().order("paid_on", { ascending: false }).order("id").limit(5),
    receipts()
      .eq("status", "paid")
      .not("billing_end", "is", null)
      .order("billing_end", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("maintenance_requests")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenant.id)
      .eq("hostel_id", property.id)
      .is("deleted_at", null)
      .gte("created_at", monthStart)
      .lt("created_at", monthEnd),
  ]);
  if (room?.error || history.error || paid.error || requests.error) throw new Error("Could not read stay");
  const through = paid.data?.billing_end ?? null;
  const balance = stayBalances(tenant, through, today);
  return {
    name,
    property: property.name,
    facts: [
      ["Stay", "Active"],
      ["Room", room?.data?.room_number ?? "Not assigned"],
      ["Phone verification", tenant.phone_verified ? "Verified" : "Pending"],
      ["Requests this month", String(requests.count ?? 0)],
      ["Monthly rent", currency(tenant.agreed_rent_amount)],
      ["Paid through", through ? formatDateInIndia(through) : "No confirmed coverage"],
      ["Due through " + formatDateInIndia(today), currency(balance?.balance.pendingAmount)],
      ["Due through month end", currency(balance?.period.pendingAmount)],
    ],
    receipts: history.data.map((row) => ({
      date: formatDateInIndia(row.paid_on),
      amount: currency(Number(row.amount)),
      status: row.status,
      period:
        row.billing_start && row.billing_end
          ? formatDateInIndia(row.billing_start) + " – " + formatDateInIndia(row.billing_end)
          : "Coverage unavailable",
    })),
  };
}
