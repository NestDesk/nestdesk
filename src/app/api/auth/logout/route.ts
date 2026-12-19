import { NextRequest, NextResponse } from "next/server";
import { applySupabaseCookies, logoutFromSession } from "../../../../lib/auth";

export async function POST(request: NextRequest) {
  const { cookiesToSet, error } = await logoutFromSession(request);
  // Portal menus navigate after this fetch. A 307 would replay the POST at "/".
  const response = error
    ? NextResponse.json({ error: "Could not sign out." }, { status: 500 })
    : new NextResponse(null, { status: 204 });

  applySupabaseCookies(response, cookiesToSet);

  return response;
}
