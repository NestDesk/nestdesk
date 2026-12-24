"use client";

import { BottomBar } from "../layout/BottomBar";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { AdminSidebar } from "./AdminSidebar";
import { AdminTopBar } from "./AdminTopBar";

import type { AdminPermission, AdminRole } from "../../lib/admin/permissions";

interface AdminShellProps {
  permissions: readonly AdminPermission[];
  role: AdminRole;
  children: React.ReactNode;
}

export function AdminShell({ children, permissions, role }: AdminShellProps) {
  const pathname = usePathname();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  return (
    <div className="workspace admin-workspace flex h-dvh overflow-hidden bg-background">
      <AdminSidebar permissions={permissions} collapsed={isSidebarCollapsed} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <AdminTopBar
          role={role}
          permissions={permissions}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        />
        <main className="workspace-main min-h-0 flex-1 overflow-y-auto">
          <div key={pathname} className="workspace-page relative mx-auto w-full max-w-[1500px]">
            {children}
          </div>
        </main>
        <BottomBar portal="admin" permissions={permissions} />
      </div>
    </div>
  );
}
