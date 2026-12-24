import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "../../../../../../lib/admin/access";
import { createAdminClient } from "../../../../../../lib/supabase/admin";

export async function POST(request: NextRequest, { params }: { params: Promise<{ ownerId: string }> }) {
  const access = await requireAdmin("plans");
  if (access.denied) return access.denied;
  const owner = z
    .string()
    .uuid()
    .safeParse((await params).ownerId);
  const plan = z
    .object({ customPlanId: z.string().uuid() })
    .safeParse(await request.json().catch(() => null));
  if (!owner.success || !plan.success)
    return NextResponse.json({ error: "Select a valid owner and plan." }, { status: 400 });
  const { error } = await createAdminClient().rpc("offer_admin_plan", {
    p_actor: access.user.id,
    p_owner: owner.data,
    p_plan: plan.data.customPlanId,
  });
  if (error)
    return NextResponse.json(
      {
        error:
          error.message === "current term"
            ? "This plan is already active for this owner."
            : "Could not offer the plan. Check availability and try again.",
      },
      { status: 409 },
    );
  return NextResponse.json({ success: true });
}
