import { requireAdminPage } from "../../../lib/admin/access";
import { createAdminClient } from "../../../lib/supabase/admin";
import { Heading, Unavailable } from "../../../components/admin/AdminUI";
import { StaffControls } from "./StaffControls";

export default async function AccessPage() {
  const { user } = await requireAdminPage("access");
  const admin = createAdminClient();
  const [staff, sessions] = await Promise.all([
    admin.rpc("admin_staff_directory"),
    admin
      .from("admin_preview_sessions")
      .select("id, staff_id, target_role, case_id, expires_at")
      .is("ended_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("expires_at"),
  ]);
  return (
    <div className="space-y-5">
      <Heading
        title="Team & access"
        description="Manage individual company accounts and end active support sessions."
        help="Grants are bound to a verified account ID. Permissions are checked on the server. Role changes revoke open previews and are audited."
      />
      {staff.error || sessions.error || !staff.data?.length ? (
        <Unavailable>
          Staff controls are unavailable. Check the admin access migration and initial administrator grant. No
          access changes can be made here yet.
        </Unavailable>
      ) : (
        <StaffControls staff={staff.data} sessions={sessions.data ?? []} actorId={user.id} />
      )}
    </div>
  );
}
