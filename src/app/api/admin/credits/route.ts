import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "../../../../lib/admin/access";
import { createAdminClient } from "../../../../lib/supabase/admin";

const adjustment = z
  .object({
    requestId: z.string().uuid(),
    ownerId: z.string().uuid(),
    note: z.string().trim().min(4).max(500),
    amountPaise: z.number().int().min(100).max(10_000_000).optional(),
    reverseId: z.string().uuid().optional(),
  })
  .refine((input) => Boolean(input.amountPaise) !== Boolean(input.reverseId));

export async function POST(request: NextRequest) {
  const access = await requireAdmin("credits");
  if (access.denied) return access.denied;
  const parsed = adjustment.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Provide a reason and either a valid credit amount or a transaction to reverse." },
      { status: 400 },
    );
  const { requestId, ownerId, note, amountPaise, reverseId } = parsed.data;
  const { data, error } = await createAdminClient().rpc("adjust_admin_credit", {
    p_actor: access.user.id,
    p_request: requestId,
    p_owner: ownerId,
    p_reason: note,
    p_amount: amountPaise ?? null,
    p_reverse: reverseId ?? null,
  });
  if (error || typeof data !== "number") {
    const message =
      error?.message === "insufficient balance"
        ? "Current balance is too low to reverse this adjustment."
        : error?.message === "already reversed"
          ? "This entry was already reversed. Refresh the history."
          : "Could not confirm the adjustment. Check the ledger before trying again.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
  return NextResponse.json({ success: true, newBalancePaise: data });
}
