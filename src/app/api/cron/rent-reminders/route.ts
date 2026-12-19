import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { loadRentReminders, sendRentReminderForTenant } from "../../../../lib/messaging/rent-reminder";

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  const isVercelCron = request.headers.get("user-agent")?.includes("vercel-cron/1.0") ?? false;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!cronSecret && !isVercelCron) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  try {
    const { reminders } = await loadRentReminders(admin, { scheduled: true });
    const results = [];
    for (const row of reminders) {
      results.push({ tenantId: row.tenantId, ...await sendRentReminderForTenant(admin, row) });
    }
    return NextResponse.json({ ok: true, processed: results.length, results });
  } catch {
    return NextResponse.json({ error: "Could not process rent reminders." }, { status: 500 });
  }
}
