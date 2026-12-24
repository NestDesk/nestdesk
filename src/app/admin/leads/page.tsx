import { requireAdminPage } from "../../../lib/admin/access";
import { Leads } from "./Leads";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { role } = await requireAdminPage("leads");
  const status = (await searchParams).status ?? "";
  return (
    <Leads
      initial={["fresh", "contacted", "closed", "rejected"].includes(status) ? status : "all"}
      manage={role === "administrator"}
    />
  );
}
