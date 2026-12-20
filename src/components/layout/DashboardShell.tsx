"use client";

import { BottomBar } from "../layout/BottomBar";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { IdleTimeoutEnforcer } from "../auth/IdleTimeoutEnforcer";
import { Button } from "../ui/button";
import { type OwnerPlan, type SubscriptionStatus } from "../../lib/subscriptions";
import type { PortalAccount } from "../../lib/portal-account";

interface DashboardShellProps {
  children: React.ReactNode;
  title?: string;
  isPhoneVerified: boolean;
  account: PortalAccount;
}

export function OwnerLoadError({ message }: { message: string }) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-xl space-y-3 p-6">
      <p role="alert" className="font-medium">{message}</p>
      <Button variant="outline" onClick={() => router.refresh()}>Try again</Button>
    </div>
  );
}

export function DashboardShell({
  children,
  title,
  isPhoneVerified,
  account,
}: DashboardShellProps) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<OwnerPlan | null>(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus | "free">("free");
  const [subscriptionLoaded, setSubscriptionLoaded] = useState(false);
  const [propertyWarning, setPropertyWarning] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let activeRequest: AbortController | undefined;

    async function loadPortalStatus() {
      activeRequest?.abort();
      const request = new AbortController();
      activeRequest = request;
      try {
        const response = await fetch("/api/owner/subscription/current?view=portal", {
          cache: "no-store", signal: request.signal,
        });
        if (!response.ok) throw new Error("Could not load portal status.");
        const payload = await response.json() as {
          plan: OwnerPlan; subscription?: { status?: SubscriptionStatus | "free" } | null;
          propertyState: "none" | "inactive" | "active" | null;
        };
        if (request.signal.aborted) return;
        setCurrentPlan(payload.plan);
        setSubscriptionStatus(payload.subscription?.status ?? "free");
        setPropertyWarning(payload.propertyState === "none"
          ? "You don’t have any properties yet. Add one to start managing rooms, tenants, and payments."
          : payload.propertyState === "inactive"
            ? "All your properties are inactive. Activate one to start accepting tenants and managing rooms."
            : null);
      } catch {
        // Keep the last confirmed state if a later refresh fails.
      } finally {
        if (!request.signal.aborted) setSubscriptionLoaded(true);
      }
    }

    void loadPortalStatus();
    window.addEventListener("hostel-status-changed", loadPortalStatus);
    return () => {
      activeRequest?.abort();
      window.removeEventListener("hostel-status-changed", loadPortalStatus);
    };
  }, []);

  const freePlanAllowedPrefixes = [
    "/dashboard",
    "/tenants",
    "/payments",
    "/subscriptions",
    "/hostels",
    "/profile",
    "/settings",
  ];

  const showUpgradeOverlay =
    subscriptionLoaded &&
    currentPlan === "free" &&
    // Food/Mess renders its own upgrade prompt from the API's plan check.
    pathname !== "/food-mess" &&
    !freePlanAllowedPrefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );

  return (
    <div className="workspace owner-workspace flex h-dvh overflow-hidden bg-background">
      <IdleTimeoutEnforcer />
      <Sidebar
        collapsed={isSidebarCollapsed}
        isPhoneVerified={isPhoneVerified}
        currentPlan={currentPlan ?? "free"}
        propertyWarning={propertyWarning}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          title={title}
          account={account}
          subscriptionPlan={currentPlan ?? "free"}
          subscriptionStatus={subscriptionStatus}

          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        />
        <main className="workspace-main min-h-0 flex-1 overflow-y-auto">
          <div key={pathname} className="workspace-page relative mx-auto w-full max-w-[1500px]">
            <div
              inert={showUpgradeOverlay}
              className={
                showUpgradeOverlay
                  ? "pointer-events-none select-none blur-sm transition duration-200"
                  : "transition duration-200"
              }
            >
              {children}
            </div>

            {showUpgradeOverlay ? (
              <div className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center p-4">
                <div className="w-full max-w-xl rounded-[2rem] border border-border bg-background/95 p-8 text-center shadow-2xl shadow-black/10 backdrop-blur-xl">
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">
                    Upgrade required
                  </p>
                  <h2 className="mt-4 text-2xl font-semibold text-foreground">
                    This page is included in paid plans only.
                  </h2>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    Upgrade to manage occupancy, expenses, Food/Mess, notices and
                    maintenance, send rent reminders and view reports.
                  </p>
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                    <Button
                      type="button"
                      onClick={() => router.push("/subscriptions")}
                    >
                      Update plan
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => router.push("/dashboard")}
                    >
                      Go to dashboard
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </main>
        <BottomBar portal="owner" isPhoneVerified={isPhoneVerified} currentPlan={currentPlan ?? "free"} propertyWarning={propertyWarning} />
      </div>
    </div>
  );
}
