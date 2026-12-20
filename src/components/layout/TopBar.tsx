"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ThemeToggle } from "./ThemeToggle";
import {
  CircleHelp,
  CreditCard,
  LayoutDashboard,
  LogOut,
  PanelLeft,
  PanelRight,
} from "lucide-react";
import { Button } from "../ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { BrandHomeLink } from "./BrandHomeLink";
import { Navbar } from "./Navbar";
import { getOwnerPageDetails } from "./owner-page-details";
import { getTenantPageDetails } from "./tenant-page-details";
import type { PortalType } from "./Sidebar";
import {
  formatPlanLabel,
  type OwnerPlan,
  type SubscriptionStatus,
} from "../../lib/subscriptions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { getPortalAccount, type PortalAccount } from "../../lib/portal-account";

type SubscriptionSnapshot = {
  plan: OwnerPlan;
  status: SubscriptionStatus | "free";
};

interface TopBarProps {
  title?: string;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  portal?: PortalType;
  userName?: string;
  account?: PortalAccount;
  subscriptionPlan?: OwnerPlan;
  subscriptionStatus?: SubscriptionStatus | "free";
}

export function TopBar({
  title,
  isSidebarCollapsed = false,
  onToggleSidebar,
  portal = "owner",
  userName,
  account,
  subscriptionPlan,
  subscriptionStatus,
}: TopBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const activePage =
    portal === "tenant"
      ? getTenantPageDetails(pathname)
      : getOwnerPageDetails(pathname);
  const ActivePageIcon = activePage?.icon;
  const [fetchedUser, setFetchedUser] = useState<PortalAccount | null>(null);
  const user = account ?? fetchedUser;
  const [subscription, setSubscription] = useState<SubscriptionSnapshot>({
    plan: subscriptionPlan ?? "free",
    status: subscriptionStatus ?? "free",
  });
  const [loggingOut, setLoggingOut] = useState(false);
  const userLoadedRef = useRef(false);

  useEffect(() => {
    if (account || userLoadedRef.current) {
      return;
    }

    userLoadedRef.current = true;

    async function loadUser() {
      const { createClient } = await import("../../lib/supabase/client");
      const supabase = createClient();
      const { data: authData } = await supabase.auth.getUser();

      const authUser = authData.user;

      if (!authUser) {
        setFetchedUser(null);
        return;
      }

      setFetchedUser(getPortalAccount(authUser, portal === "tenant" ? "Tenant" : "Owner", userName));
    }

    loadUser().catch(() => {
      setFetchedUser(null);
    });
  }, [account, portal, userName]);

  useEffect(() => {
    if (subscriptionPlan === undefined && subscriptionStatus === undefined) {
      return;
    }

    setSubscription({
      plan: subscriptionPlan ?? "free",
      status: subscriptionStatus ?? "free",
    });
  }, [subscriptionPlan, subscriptionStatus]);

  const statusPill = useMemo(() => {
    const plan = formatPlanLabel(subscription.plan);
    const status =
      subscription.status === "free" || subscription.status === "active"
        ? "Active"
        : subscription.status === "grace_period"
          ? "Grace period"
          : "Expired";

    const badgeClass =
      status === "Active"
        ? "bg-success/10 text-success ring-1 ring-inset ring-success/20"
        : status === "Grace period"
          ? "bg-warning/10 text-warning ring-1 ring-inset ring-warning/20"
          : "bg-destructive/10 text-destructive ring-1 ring-inset ring-destructive/20";

    return {
      planLabel: `Plan: ${plan}`,
      status,
      badgeClass,
    };
  }, [subscription.plan, subscription.status]);

  const initials = useMemo(() => {
    const source = user?.fullName || user?.email || "ND";
    const parts = source.split(" ").filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }, [user?.email, user?.fullName]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      window.location.replace("/");
    } catch {
      toast.error("Could not sign out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <Navbar
      fullWidth
      left={
        <>
          <BrandHomeLink className="lg:hidden" markClassName="size-7" />
          {onToggleSidebar ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden rounded-xl lg:inline-flex"
              onClick={onToggleSidebar}
              aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {isSidebarCollapsed ? (
                <PanelRight className="h-4 w-4" />
              ) : (
                <PanelLeft className="h-4 w-4" />
              )}
            </Button>
          ) : null}
          {activePage ? (
            <div className="relative flex min-w-0 items-center gap-2 lg:border-l lg:pl-3">
              {ActivePageIcon ? (
                <ActivePageIcon className="hidden size-[18px] shrink-0 text-primary lg:block" />
              ) : null}
              <h1 className="min-w-0 whitespace-normal break-words text-base font-semibold tracking-tight text-foreground">
                {activePage.title}
              </h1>
            </div>
          ) : null}
          {!activePage && title ? (
            <h1 className="text-sm font-semibold text-foreground">{title}</h1>
          ) : null}
        </>
      }
      right={
        <>
          <ThemeToggle />
          {portal === "owner" ? <div className="hidden items-center gap-2 rounded-full border border-border/70 bg-muted/60 px-3 py-1 text-xs text-foreground shadow-sm backdrop-blur-sm lg:inline-flex">
            <span className="font-semibold text-foreground">
              {statusPill.planLabel}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 uppercase font-semibold ${statusPill.badgeClass}`}
            >
              {statusPill.status}
            </span>
          </div> : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="rounded-full outline-none ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                aria-label="Open profile menu"
              >
                <Avatar className="size-9 border border-border">
                  {user?.avatarUrl ? (
                    <AvatarImage src={user.avatarUrl} alt={user.fullName} />
                  ) : null}
                  <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl">
              <DropdownMenuLabel className="min-w-0 px-2 py-1.5">
                <p className="truncate text-sm font-medium">
                  {user?.fullName || (portal === "tenant" ? "Tenant" : "Owner")}
                </p>
                <p className="truncate text-xs font-normal text-muted-foreground">
                  {user?.email || "Signed in"}
                </p>
                {portal === "owner" ? (
                  <p className="mt-1 text-[11px] font-medium uppercase tracking-wide text-primary">
                    {formatPlanLabel(subscription.plan)} plan
                  </p>
                ) : null}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => router.push(portal === "tenant" ? "/tenant/profile" : "/profile")}
              >
                <LayoutDashboard className="h-4 w-4" />
                My Account
              </DropdownMenuItem>
              {portal === "owner" ? (
                <DropdownMenuItem
                  className="cursor-pointer"
                  onClick={() => router.push("/subscriptions")}
                >
                  <CreditCard className="h-4 w-4" />
                  Subscriptions
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => router.push(`/help?role=${portal}`)}
              >
                <CircleHelp className="h-4 w-4" />
                Help Center
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleLogout}
                disabled={loggingOut}
                className="cursor-pointer text-red-600 focus:text-red-600"
              >
                <LogOut className="h-4 w-4" />
                {loggingOut ? "Logging out..." : "Logout"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    />
  );
}
