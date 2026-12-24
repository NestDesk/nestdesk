import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "../../../../lib/admin/access";
import { loadOverview } from "../../../../lib/admin/overview";
import { createAdminClient } from "../../../../lib/supabase/admin";

export async function GET(request: NextRequest) {
  const access = await requireAdmin();
  if (access.denied) return access.denied;
  const data = await loadOverview(
    createAdminClient(),
    access.role,
    request.nextUrl.searchParams.get("period") ?? undefined,
  );
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
