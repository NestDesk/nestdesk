import { requireAdminPage } from "../../../lib/admin/access";
import Planner from "./Planner";

export default async function AdminPlannerPage() {
  await requireAdminPage("plans");
  return <Planner />;
}
