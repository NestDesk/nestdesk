import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "../../../../lib/admin/access";
import { verifiedAdminSession } from "../../../../lib/admin/step-up";
import {
  eligibleCases,
  previewSnapshot,
  resolvePreviewScope,
  targetSchema,
} from "../../../../lib/admin/preview";
import { createAdminClient } from "../../../../lib/supabase/admin";

const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    target: targetSchema,
    caseId: z.string().uuid(),
    reason: z.enum(["access", "billing", "display"]),
  }),
  z.object({ action: z.literal("check"), id: z.string().uuid() }),
  z.object({ action: z.literal("end"), id: z.string().uuid() }),
]);

function reply(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const { user, denied, role } = await requireAdmin("viewAs");
  if (denied) return denied;
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ error: "Expected JSON." }, 415);
  }
  const parsed = command.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Invalid support request." }, 400);
  const action = parsed.data;
  const admin = createAdminClient();
  const actor = user.id;
  async function refuse(message: string) {
    await admin.from("audit_logs").insert({
      user_id: actor,
      action: "admin_preview_denied",
      table_name: "admin_preview_sessions",
      new_value:
        action.action === "start"
          ? {
              role: action.target.role,
              target_id: action.target.id,
              case_id: action.caseId,
              reason: action.reason,
            }
          : { operation: action.action, session_id: action.id },
    });
    return reply({ error: message }, 403);
  }

  const sessionId = await verifiedAdminSession(user.id, action.action === "start");
  if (!sessionId) return refuse("Verify your staff authenticator before continuing.");
  if (action.action === "start") {
    const scope = await resolvePreviewScope(admin, action.target);
    if (!scope || scope.identity === user.id) return refuse("This account is not available for preview.");
    const linked = await eligibleCases(admin, scope, user.id, role).eq("id", action.caseId).maybeSingle();
    if (linked.error || !linked.data) return refuse("Select an open case linked to this exact account.");
    let snapshot;
    try {
      snapshot = await previewSnapshot(admin, scope);
    } catch {
      return reply({ error: "Could not load this preview. No session started." }, 503);
    }

    // The audit trigger and session creation commit together. On a failed
    // insert (including a missing migration), do not return any preview data.
    const { data, error } = await admin
      .from("admin_preview_sessions")
      .insert({
        staff_id: user.id,
        auth_session_id: sessionId,
        target_id: action.target.id,
        target_user_id: scope.identity,
        target_role: action.target.role,
        property_id: scope.property.id,
        reason: action.reason,
        case_id: action.caseId,
      })
      .select("id, expires_at")
      .single();
    if (!data || error)
      return reply({ error: "Audited access is unavailable. Check the admin access migration." }, 503);
    return reply({ id: data.id, expiresAt: data.expires_at, snapshot });
  }

  const { data: session } = await admin
    .from("admin_preview_sessions")
    .select("id, case_id, target_id, target_role, target_user_id, property_id, expires_at")
    .eq("id", action.id)
    .eq("staff_id", user.id)
    .eq("auth_session_id", sessionId)
    .is("ended_at", null)
    .maybeSingle();
  if (!session) {
    // Exit retries may follow an automatic expiry or emergency revocation.
    if (action.action === "end") return reply({ ok: true });
    return refuse("Your preview has ended or was revoked.");
  }

  const expired = Date.parse(session.expires_at) <= Date.now();
  if (!expired && action.action === "check") {
    const scope = await resolvePreviewScope(admin, {
      id: session.target_id,
      role: session.target_role,
      property: session.property_id,
    });
    if (scope && scope.identity === session.target_user_id && scope.property.id === session.property_id) {
      const linked = await eligibleCases(admin, scope, user.id, role).eq("id", session.case_id).maybeSingle();
      if (linked.data) return reply({ expiresAt: session.expires_at });
    }
  }
  const outcome = expired ? "expired" : action.action === "end" ? "exited" : "scope_changed";
  const { error } = await admin
    .from("admin_preview_sessions")
    .update({ ended_at: new Date().toISOString(), ended_by: user.id, outcome })
    .eq("id", action.id)
    .eq("staff_id", user.id)
    .eq("auth_session_id", sessionId)
    .is("ended_at", null);
  if (error) return reply({ error: "Could not confirm the end of the preview." }, 503);
  return outcome === "exited" ? reply({ ok: true }) : reply({ error: "Preview access ended." }, 403);
}
