"use client";

import { BottomBar } from "../layout/BottomBar";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { AdminSidebar } from "./AdminSidebar";
import { AdminTopBar } from "./AdminTopBar";

interface AdminShellProps {
  children: React.ReactNode;
}

export function AdminShell({ children }: AdminShellProps) {
  const pathname = usePathname();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  return (
    <div className="workspace admin-workspace flex h-dvh overflow-hidden bg-background">
      <AdminSidebar collapsed={isSidebarCollapsed} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <AdminTopBar
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        />
        <main className="workspace-main min-h-0 flex-1 overflow-y-auto">
          <div key={pathname} className="workspace-page relative mx-auto w-full max-w-[1500px]">
            {children}
          </div>
        </main>
        <BottomBar portal="admin" />
      </div>
    </div>
  );
}
