import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "../supabase/admin";
import { ADMIN_ROLES, type AdminRole } from "./permissions";

// Only use an authenticated user returned by Supabase Auth. Neither application
// metadata on the client nor customer profile fields confer admin access.
export const getAdminRole = cache(async (user: User): Promise<AdminRole | null> => {
  if (!user.email_confirmed_at || !user.email) return null;
  const { data, error } = await createAdminClient()
    .from("admin_staff")
    .select("role, revoked_at")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    // Backward compatibility only while the table is absent. Once installed,
    // even the original account can be revoked. Never fall back on data errors.
    return (error.code === "PGRST205" || error.code === "42P01") &&
      user.email.toLowerCase() === "support@nestdesk.in"
      ? "administrator"
      : null;
  }
  return data && !data.revoked_at && ADMIN_ROLES.includes(data.role) ? data.role : null;
});
