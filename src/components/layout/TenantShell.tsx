"use client";

import { useState } from "react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { IdleTimeoutEnforcer } from "../auth/IdleTimeoutEnforcer";
import type { PortalAccount } from "../../lib/portal-account";

interface TenantShellProps {
  children: React.ReactNode;
  account: PortalAccount;
}

export function TenantShell({ children, account }: TenantShellProps) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <IdleTimeoutEnforcer />
      <Sidebar
        portal="tenant"
        collapsed={isSidebarCollapsed}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          portal="tenant"
          account={account}
          prefetchMobileRoutes
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() => setIsSidebarCollapsed((previous) => !previous)}
        />
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6">
          <div className="w-full animate-fade-in">{children}</div>
        </main>
      </div>
    </div>
  );
}
