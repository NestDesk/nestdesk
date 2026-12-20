"use client";

import { BottomBar } from "./BottomBar";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { IdleTimeoutEnforcer } from "../auth/IdleTimeoutEnforcer";
import type { PortalAccount } from "../../lib/portal-account";

interface TenantShellProps {
  children: React.ReactNode;
  account: PortalAccount;
  isPhoneVerified?: boolean;
}

export function TenantUnavailable({ missing }: { missing: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Card className="mx-auto max-w-xl space-y-3 p-5">
      <h2 role="alert" className="font-semibold">
        {missing ? "No stay linked to this account" : "Could not load your stay"}
      </h2>
      <p className="text-sm text-muted-foreground">
        {missing
          ? "Check that you signed in with the email used to register, or contact the property owner."
          : "Please try again. If the problem continues, contact support."}
      </p>
      <Button variant="outline" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        {pending ? "Loading…" : "Try again"}
      </Button>
    </Card>
  );
}

export function TenantShell({ children, account, isPhoneVerified }: TenantShellProps) {
  const pathname = usePathname();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  return (
    <div className="workspace tenant-workspace flex h-dvh overflow-hidden bg-background">
      <IdleTimeoutEnforcer />
      <Sidebar
        portal="tenant"
        isPhoneVerified={isPhoneVerified}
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
        <BottomBar portal="tenant" isPhoneVerified={isPhoneVerified} />
      </div>
    </div>
  );
}
