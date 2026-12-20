import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { resolveUserAccountRole, resolveUserRedirectPath } from "./lib/auth";
import { PUBLIC_PAGE_PATHS } from "./lib/public-routes";
import { validateSupabaseEnv } from "./lib/supabase/env-check";
import { createAdminClient } from "./lib/supabase/admin";
import {
  getEffectivePlan,
  normalizeOwnerPlan,
  type SubscriptionRecord,
} from "./lib/subscriptions";

const COMPANY_ADMIN_EMAIL = "support@nestdesk.in";

const PUBLIC_UTILITY_PATHS = [
  "/login",
  "/register",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
  "/join",
];

const PUBLIC_PREFIXES = ["/.well-known/", "/.well-known"];
// Paths that require guest state (redirect logged-in users away)
const AUTH_ONLY_PATHS = [
  "/login",
  "/register",
  "/verify-email",
  "/forgot-password",
  "/tenant/register",
];

const FREE_PLAN_ALLOWED_PATHS = [
  "/dashboard",
  "/tenants",
  "/payments",
  "/subscriptions",
  "/hostels",
  "/profile",
  "/settings",
];

function isTenantRoute(pathname: string) {
  return pathname === "/tenant" || pathname.startsWith("/tenant/");
}

function isFreePlanAllowedPath(pathname: string) {
  return FREE_PLAN_ALLOWED_PATHS.some(
    (allowed) => pathname === allowed || pathname.startsWith(`${allowed}/`),
  );
}

function shouldBypassAuthCheck(pathname: string) {
  return (
    pathname === "/.well-known/assetlinks.json" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_vercel/insights/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/favicon")
  );
}

function isPublicUtility(pathname: string) {
  return (
    PUBLIC_UTILITY_PATHS.includes(pathname) ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/join/") ||
    pathname.startsWith("/tenant/register") ||
    PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}

function inferPreferredRole(pathname: string, redirectTo?: string | null) {
  if (isTenantRoute(pathname)) {
    return "tenant" as const;
  }

  if (redirectTo && isTenantRoute(redirectTo)) {
    return "tenant" as const;
  }

  if (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/onboarding" ||
    pathname.startsWith("/subscriptions")
  ) {
    return "owner" as const;
  }

  return null;
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // A reset email can return to the configured site URL instead of the
  // requested callback. Exchange its one-time code before any session refresh
  // or logged-in redirects can take over the request.
  if (pathname === "/auth/callback") return NextResponse.next();

  const resetPage = pathname === "/reset-password" || pathname === "/auth/reset-password";
  const recoveryPage = resetPage || pathname === "/forgot-password";
  if (recoveryPage || pathname === "/" || pathname === "/login") {
    const code = searchParams.get("code");
    const tokenHash = searchParams.get("token_hash");
    const type = searchParams.get("type");
    if (code || (tokenHash && (type || recoveryPage))) {
      const callback = new URL("/auth/callback", request.url);
      if (code) callback.searchParams.set("code", code);
      if (tokenHash) callback.searchParams.set("token_hash", tokenHash);
      if (type) callback.searchParams.set("type", type);
      if (recoveryPage || searchParams.get("next") === "/reset-password") {
        callback.searchParams.set("next", "/reset-password");
      }
      const redirect = NextResponse.redirect(callback);
      redirect.headers.set("Cache-Control", "private, no-store");
      redirect.headers.set("Referrer-Policy", "no-referrer");
      return redirect;
    }
    if ((resetPage || type === "recovery") && (searchParams.has("error") || searchParams.has("error_code"))) {
      return NextResponse.redirect(new URL("/forgot-password?error=invalid_or_expired_link", request.url));
    }
  }

  // Anonymous public requests need no session lookup. Keep cookie refresh
  // for existing sessions, including personalized home and help pages.
  const isPublicPage = PUBLIC_PAGE_PATHS.some((path) => path === pathname);
  if (shouldBypassAuthCheck(pathname) || (isPublicPage && !request.headers.has("cookie"))) {
    return NextResponse.next({ request });
  }

  const { url, anonKey } = validateSupabaseEnv();

  // Build a mutable response so Supabase can refresh the session cookie inline.
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // IMPORTANT: use getUser() not getSession() — validates JWT with Supabase server
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isLoggedIn = !!user;

  if (resetPage && !user) {
    return NextResponse.redirect(new URL("/forgot-password?error=invalid_or_expired_link", request.url));
  }
  if (pathname === "/auth/reset-password") {
    return NextResponse.redirect(new URL("/reset-password", request.url));
  }

  // Redirect authenticated users away from auth-only pages
  const resetError = pathname === "/forgot-password" &&
    ["invalid_or_expired_link", "reset_browser_mismatch"].includes(searchParams.get("error") ?? "");
  if (isLoggedIn && AUTH_ONLY_PATHS.includes(pathname) && !resetError) {
    const requestedRedirectTo = request.nextUrl.searchParams.get("redirectTo");
    const safeRedirectTarget =
      requestedRedirectTo &&
      requestedRedirectTo.startsWith("/") &&
      !requestedRedirectTo.startsWith("//")
        ? requestedRedirectTo
        : null;

    const preferredRole = inferPreferredRole(pathname, safeRedirectTarget);
    const dest =
      safeRedirectTarget ??
      (await resolveUserRedirectPath(user, { preferredRole }));
    return NextResponse.redirect(new URL(dest, request.url));
  }

  // Company admin: redirect away from owner/tenant areas into /admin
  if (isLoggedIn && user.email === COMPANY_ADMIN_EMAIL) {
    if (
      pathname.startsWith("/dashboard") ||
      isTenantRoute(pathname) ||
      pathname.startsWith("/onboarding") ||
      pathname.startsWith("/subscriptions")
    ) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
  }

  // Non-admin: block access to /admin
  if (
    isLoggedIn &&
    user.email !== COMPANY_ADMIN_EMAIL &&
    pathname.startsWith("/admin")
  ) {
    const roleState = await resolveUserAccountRole(user);
    const fallbackPath = roleState.role === "tenant" ? "/tenant/dashboard" : "/dashboard";
    return NextResponse.redirect(new URL(fallbackPath, request.url));
  }

  const restrictTenants =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/subscriptions") ||
    pathname === "/onboarding";
  const tenantRoute = isTenantRoute(pathname);
  if (isLoggedIn && user.email !== COMPANY_ADMIN_EMAIL && (tenantRoute || restrictTenants)) {
    const roleState = await resolveUserAccountRole(user);

    if (tenantRoute && roleState.role !== "tenant") {
      const fallbackPath = roleState.role === "owner" ? "/dashboard" : "/onboarding";
      return NextResponse.redirect(new URL(fallbackPath, request.url));
    }

    if (restrictTenants && roleState.role === "tenant") {
      return NextResponse.redirect(new URL("/tenant/dashboard", request.url));
    }
  }

  if (
    isLoggedIn &&
    user.email !== COMPANY_ADMIN_EMAIL &&
    (pathname.startsWith("/dashboard") || pathname === "/rent-reminders" || pathname.startsWith("/rent-reminders/")) &&
    !isFreePlanAllowedPath(pathname)
  ) {
    const admin = createAdminClient();
    const { data: owner } = await admin
      .from("owners")
      .select("id, plan")
      .eq("user_id", user.id)
      .maybeSingle();

    if (owner) {
      const { data: subscription } = await admin
        .from("subscriptions")
        .select("plan, status, ends_at")
        .eq("owner_id", owner.id)
        .in("status", ["active", "grace_period"])
        .order("starts_at", { ascending: false })
        .limit(1)
        .maybeSingle<SubscriptionRecord>();

      const effectivePlan = getEffectivePlan(subscription ?? null);

      if (normalizeOwnerPlan(effectivePlan) === "free") {
        return NextResponse.redirect(new URL("/subscriptions", request.url));
      }
    }
  }

  // Protect non-public routes
  if (!isLoggedIn && !isPublicPage && !isPublicUtility(pathname)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - public files (images, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
