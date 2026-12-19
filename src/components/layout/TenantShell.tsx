"use client";

import { BottomBar } from "../layout/BottomBar";
import { usePathname } from "next/navigation";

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
  const pathname = usePathname();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  return (
    <div className="workspace tenant-workspace flex h-dvh overflow-hidden bg-background">
      <IdleTimeoutEnforcer />
      <Sidebar
        portal="tenant"
        collapsed={isSidebarCollapsed}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          portal="tenant"
          account={account}

          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() => setIsSidebarCollapsed((previous) => !previous)}
        />
        <main className="workspace-main min-h-0 flex-1 overflow-y-auto">
          <div key={pathname} className="workspace-page relative mx-auto w-full max-w-[1500px]">{children}</div>
        </main>
        <BottomBar portal="tenant" />
      </div>
    </div>
  );
}
