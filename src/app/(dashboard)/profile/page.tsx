import { redirect } from "next/navigation";
import { OwnerProfileCard, ProfileUnavailable } from "../../../components/profile/OwnerProfileCard";
import { normalizeIndianPhoneDigits } from "../../../lib/phone";
import { getPortalAccount } from "../../../lib/portal-account";
import { createAdminClient } from "../../../lib/supabase/admin";
import { getAuthenticatedUser } from "../../../lib/supabase/server";

export default async function OwnerProfilePage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const admin = createAdminClient();
  const { data: owner, error } = await admin
    .from("owners")
    .select(
      "id, full_name, phone, phone_verified, phone_verified_at, address_line1, address_line2, landmark, city, state, pincode, onboarding_completed, created_at",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !owner) return <ProfileUnavailable />;

  const properties = () => admin.from("hostels")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", owner.id);
  const [all, active] = await Promise.all([properties(), properties().eq("is_active", true)]);
  const account = getPortalAccount(user, "Owner", owner.full_name);

  return (
    <OwnerProfileCard
      initial={{
        fullName: account.fullName,
        phone: normalizeIndianPhoneDigits(owner.phone ?? ""),
        addressLine1: owner.address_line1 ?? "",
        addressLine2: owner.address_line2 ?? "",
        landmark: owner.landmark ?? "",
        city: owner.city ?? "",
        state: owner.state ?? "",
        pincode: owner.pincode ?? "",
      }}
      email={account.email}
      avatarUrl={account.avatarUrl}
      memberSince={owner.created_at}
      onboardingCompleted={owner.onboarding_completed}
      phoneVerified={owner.phone_verified}
      phoneVerifiedAt={owner.phone_verified_at}
      properties={all.count == null || active.count == null || all.error || active.error
        ? null
        : { total: all.count, active: active.count }}
    />
  );
}
