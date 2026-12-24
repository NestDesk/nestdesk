import type { Metadata } from "next";
import { requireAdminPage } from "../../lib/admin/access";
import { AdminShell } from "../../components/admin/AdminShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { role, permissions } = await requireAdminPage();
  return (
    <AdminShell role={role} permissions={permissions}>
      {children}
    </AdminShell>
  );
}
