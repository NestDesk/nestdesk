import { requireAdminPage } from "../../../lib/admin/access";
import { CustomerDirectory } from "../../../components/admin/CustomerDirectory";

export const dynamic = "force-dynamic";

export default async function AdminPropertiesPage() {
  await requireAdminPage("customers");
  return <CustomerDirectory kind="properties" />;
}
