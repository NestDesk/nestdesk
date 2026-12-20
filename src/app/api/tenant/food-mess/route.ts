import { NextResponse } from "next/server";
import { getTenantMessContext } from "../../../../lib/food-mess-tenant";

export async function GET() {
  const context = await getTenantMessContext();
  if (context instanceof NextResponse) return context;
  const headers = { "Cache-Control": "private, no-store" };
  if (context.state !== "active") {
    return NextResponse.json({ menu: null, [context.state]: true }, { headers });
  }
  return NextResponse.json({ menu: context.menu }, { headers });
}
