import type { User } from "@supabase/supabase-js";

export function getPortalAccount(user: User, fallback: string, preferredName?: string) {
  const { full_name, avatar_url } = user.user_metadata ?? {};
  return {
    fullName: preferredName?.trim() ||
      (typeof full_name === "string" ? full_name.trim() : "") ||
      user.email?.split("@")[0] || fallback,
    email: user.email ?? "",
    avatarUrl: (typeof avatar_url === "string" ? avatar_url.trim() : "") || null,
  };
}

export type PortalAccount = ReturnType<typeof getPortalAccount>;
