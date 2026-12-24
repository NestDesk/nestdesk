import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "../../../../../lib/admin/access";
import { createAdminClient } from "../../../../../lib/supabase/admin";
import { readAllPages } from "../../../../../lib/supabase/read-all-pages";

const querySchema = z.object({
  ownerId: z.string().uuid("Invalid owner ID."),
});

export async function GET(request: NextRequest) {
  const { denied } = await requireAdmin("credits");
  if (denied) return denied;

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({ ownerId: url.searchParams.get("ownerId") });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid query." }, { status: 400 });
  }

  const admin = createAdminClient();
  try {
    const history = await readAllPages((from, to) =>
      admin
        .from("credit_transactions")
        .select(
          "id, event_type, amount_paise, balance_before, balance_after, note, payment_order_id, reversal_of, created_by, created_at",
        )
        .eq("owner_id", parsed.data.ownerId)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    );
    return NextResponse.json({ history }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json(
      { error: "The complete credit history could not be verified." },
      { status: 500 },
    );
  }
}
