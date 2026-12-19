import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "../../../../lib/supabase/server";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { loadRentReminders, sendRentReminderForTenant } from "../../../../lib/messaging/rent-reminder";
import { reminderMessage } from "../../../../lib/messaging/rent-reminder-details";

async function getOwnerContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: NextResponse.json({ error: "Unauthorized." }, { status: 401 }) };
  }

  const admin = createAdminClient();
  const { data: owner, error: ownerError } = await admin
    .from("owners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (ownerError) {
    return { error: NextResponse.json({ error: ownerError.message }, { status: 500 }) };
  }

  if (!owner) {
    return {
      error: NextResponse.json({ error: "Owner account not found." }, { status: 403 }),
    };
  }

  return { ownerId: owner.id };
}

export async function GET() {
  const ctx = await getOwnerContext();
  if ("error" in ctx) return ctx.error;
  try {
    const data = await loadRentReminders(createAdminClient(), { ownerId: ctx.ownerId });
    return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load rent reminders." }, { status: 500 });
  }
}

const requestSchema = z.object({
  tenantIds: z.array(z.uuid()).min(1).max(1000),
  previews: z.record(z.uuid(), z.object({ phone: z.string(), message: z.string() })).optional(),
});

export async function POST(request: NextRequest) {
  const ctx = await getOwnerContext();
  if ("error" in ctx) return ctx.error;
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reminder selection." }, { status: 400 });
  }

  const admin = createAdminClient();
  const tenantIds = [...new Set(parsed.data.tenantIds)];
  const { previews } = parsed.data;
  const results = [];
  for (let offset = 0; offset < tenantIds.length; offset += 100) {
    const batch = tenantIds.slice(offset, offset + 100);
    try {
      const { today, reminders } = await loadRentReminders(admin, { ownerId: ctx.ownerId, tenantIds: batch });
      const byId = new Map(reminders.map((row) => [row.tenantId, row]));
      for (const tenantId of batch) {
        const row = byId.get(tenantId);
        const preview = previews?.[tenantId];
        // A new payment may have advanced the cycle since the owner reviewed it.
        if (!row) {
          results.push({ tenantId, sent: false, reason: "This tenant is no longer eligible." });
          continue;
        }
        const needsReview = previews !== undefined || row.start > today;
        if (needsReview && (preview?.phone !== row.phone || preview?.message !== reminderMessage(row))) {
          results.push({ tenantId, sent: false, reason: "Details changed. Review the updated reminder." });
          continue;
        }
        results.push({ tenantId, ...await sendRentReminderForTenant(admin, row) });
      }
    } catch {
      for (const tenantId of batch) {
        if (!results.some((result) => result.tenantId === tenantId)) {
          results.push({ tenantId, sent: false, reason: "Could not verify reminder status. Refresh before retrying." });
        }
      }
    }
  }
  return NextResponse.json({
    ok: true, requested: tenantIds.length, sent: results.filter((result) => result.sent).length, results,
  });
}
