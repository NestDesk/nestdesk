import { createClient } from "../supabase/server";
import { hasRecentStaffFactor } from "./permissions";

// getClaims validates the JWT signature. getUser in requireAdmin independently
// verifies the caller and the staff grant is always looked up server-side.
export async function verifiedAdminSession(userId: string, fresh = false) {
  const auth = (await createClient()).auth;
  const { data, error } = await auth.getClaims();
  const claims = data?.claims;
  if (error || !claims || claims.sub !== userId || claims.aal !== "aal2" || !claims.session_id) return null;
  if (fresh && !hasRecentStaffFactor(claims.amr, Math.floor(Date.now() / 1000))) return null;
  return claims.session_id;
}
