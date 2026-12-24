import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "../../../../lib/admin/access";
import { ADMIN_ROLES } from "../../../../lib/admin/permissions";
import { verifiedAdminSession } from "../../../../lib/admin/step-up";
import { createAdminClient } from "../../../../lib/supabase/admin";

const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("grant"),
    email: z.string().trim().email().max(254),
    role: z.enum(ADMIN_ROLES).nullable(),
    targetId: z.string().uuid().nullable(),
  }),
  z.object({ action: z.literal("revokeSession"), id: z.string().uuid() }),
]);

export async function POST(request: Request) {
  const { user, denied } = await requireAdmin("access");
  if (denied) return denied;
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "Expected JSON." }, { status: 415 });
  }
  const parsed = command.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const admin = createAdminClient();
  const action = parsed.data;
  if (action.action === "revokeSession") {
    // Emergency containment should not be delayed by an MFA prompt.
    const now = new Date().toISOString();
    const { error, data } = await admin
      .from("admin_preview_sessions")
      .update({ ended_at: now, ended_by: user.id, outcome: "revoked" })
      .eq("id", action.id)
      .is("ended_at", null)
      .gt("expires_at", now)
      .select("id")
      .maybeSingle();
    if (error || !data)
      return NextResponse.json(
        { error: "Session ended or unavailable. Refresh to confirm." },
        { status: 409 },
      );
  } else {
    if (!(await verifiedAdminSession(user.id, true))) {
      return NextResponse.json({ error: "A fresh authenticator check is required." }, { status: 403 });
    }
    const { error, data } = await admin.rpc("set_admin_staff", {
      p_actor: user.id,
      p_email: action.email,
      p_role: action.role,
      p_target: action.targetId,
    });
    if (error || data !== true) {
      return NextResponse.json(
        {
          error:
            "No change made. Check the verified staff email, existing role and access migration. You cannot edit your own role.",
        },
        { status: 409 },
      );
    }
  }
  return NextResponse.json({ ok: true });
}
