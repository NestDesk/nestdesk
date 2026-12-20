/**
 * /auth/callback
 *
 * Supabase redirects here after email verification and password recovery.
 * It exchanges the one-time auth payload for a live session and redirects the user.
 */
import { NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import {
  applySupabaseCookies,
  exchangeAuthForSession,
  resolveUserRedirectPath,
} from "../../../lib/auth";

const RESET_PASSWORD_PATH = "/reset-password";
const LEGACY_RESET_PASSWORD_PATH = "/auth/reset-password";
const FORGOT_PASSWORD_PATH = "/forgot-password";

function sanitizeNextPath(nextPath: string | null) {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return null;
  }

  return nextPath;
}

function buildErrorRedirect(origin: string, path: string, error: string) {
  const url = new URL(path, origin);
  url.searchParams.set("error", error);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  // Older emails can have an extra layer of escaping on the reset path.
  const nextPath = sanitizeNextPath(searchParams.get("next")?.replace(/^%2f/i, "/") ?? null);
  const isRecoveryFlow =
    type === "recovery" ||
    nextPath === RESET_PASSWORD_PATH ||
    nextPath === LEGACY_RESET_PASSWORD_PATH;
  const otpType = type ?? (isRecoveryFlow ? "recovery" : null);

  if (!code && !(tokenHash && otpType)) {
    return isRecoveryFlow
      ? buildErrorRedirect(origin, FORGOT_PASSWORD_PATH, "invalid_or_expired_link")
      : buildErrorRedirect(origin, "/login", "missing_code");
  }

  const { data, error, cookiesToSet } = await exchangeAuthForSession(request, {
    code: code ?? undefined,
    tokenHash: tokenHash ?? undefined,
    otpType,
  });

  if (error || !data.session) {
    if (error?.code === "pkce_code_verifier_not_found" && (isRecoveryFlow || (!type && !nextPath))) {
      return buildErrorRedirect(origin, FORGOT_PASSWORD_PATH, "reset_browser_mismatch");
    }
    return isRecoveryFlow
      ? buildErrorRedirect(origin, FORGOT_PASSWORD_PATH, "invalid_or_expired_link")
      : buildErrorRedirect(origin, "/login", "invalid_link");
  }

  // PKCE records recovery in the verifier cookie, even if Supabase drops
  // the next parameter when falling back to the configured site URL.
  const recovered = "redirectType" in data && data.redirectType === "recovery";
  const redirectPath = isRecoveryFlow || recovered
    ? RESET_PASSWORD_PATH
    : nextPath ?? await resolveUserRedirectPath(data.session.user);

  const finalResponse = NextResponse.redirect(`${origin}${redirectPath}`);
  finalResponse.headers.set("Cache-Control", "private, no-store");
  applySupabaseCookies(finalResponse, cookiesToSet);

  return finalResponse;
}
