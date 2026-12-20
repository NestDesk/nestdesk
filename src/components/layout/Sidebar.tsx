"use client";

import { BrandHomeLink } from "./BrandHomeLink";
import { Indicator } from "../ui/motion";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  LayoutDashboard,
  Building2,
  Users,
  BedDouble,
  CreditCard,
  WalletCards,
  BarChart2,
  BellRing,
  Wrench,
  UserCircle2,
  Rocket,
  Settings,
  AlertCircle,
  Megaphone,
  Utensils,
  FileText,
} from "lucide-react";
import { cn } from "../../lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { type OwnerPlan } from "../../lib/subscriptions";

export const ownerNavItems = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "My Properties", href: "/hostels", icon: Building2 },
  { label: "Occupancy", href: "/occupancy", icon: BedDouble },
  { label: "Tenants", href: "/tenants", icon: Users },
  { label: "Payments", href: "/payments", icon: CreditCard },
  { label: "Rent Reminders", href: "/rent-reminders", icon: BellRing },
  { label: "Expenses", href: "/expenses", icon: WalletCards },
  { label: "Reports", href: "/reports", icon: BarChart2 },
  { label: "Notices", href: "/notices", icon: Megaphone },
  { label: "Food/Mess", href: "/food-mess", icon: Utensils },
  { label: "Maintenance", href: "/maintenance", icon: Wrench },
  { label: "My Profile", href: "/profile", icon: UserCircle2 },
  { label: "Settings", href: "/settings", icon: Settings },
  { label: "Subscriptions & Usage", href: "/subscriptions", icon: Rocket },
];

export const tenantNavItems = [
  { label: "Dashboard", href: "/tenant/dashboard", icon: LayoutDashboard },
  { label: "My Profile", href: "/tenant/profile", icon: UserCircle2 },
  { label: "Notices", href: "/tenant/notices", icon: Megaphone },
  { label: "Food/Mess", href: "/tenant/food-mess", icon: Utensils },
  { label: "Maintenance", href: "/tenant/maintenance", icon: Wrench },
  { label: "Support Staff", href: "/tenant/support-staff", icon: Users },
  { label: "Payments", href: "/tenant/payments", icon: CreditCard },
  { label: "Terms & Conditions", href: "/tenant/terms", icon: FileText },
];

export type PortalType = "owner" | "tenant";

interface SidebarProps {
  collapsed?: boolean;
  mobile?: boolean;
  onNavigate?: () => void;
  isPhoneVerified?: boolean;
  currentPlan?: OwnerPlan;
  propertyWarning?: string | null;
  portal?: PortalType;
}

const freePlanAllowedPages = new Set([
  "/dashboard",
  "/tenants",
  "/payments",
  "/subscriptions",
  "/hostels",
  "/profile",
  "/settings",
]);

const isFreePlanAllowedSidebarHref = (href: string) =>
  freePlanAllowedPages.has(href) ||
  freePlanAllowedPages.has(
    href.split("/")[1] ? `/${href.split("/")[1]}` : href,
  );

export function Sidebar({
  collapsed = false,
  mobile = false,
  onNavigate,
  isPhoneVerified = true,
  currentPlan,
  propertyWarning,
  portal = "owner",
}: SidebarProps) {
  const pathname = usePathname();
  const navItems = portal === "tenant" ? tenantNavItems : ownerNavItems;

  return (
    <aside
      className={cn(
        "sidebar-surface relative z-30 flex h-full flex-col overflow-hidden border-r shadow-[inset_-1px_0_0_hsl(var(--sidebar-border)/0.65)] transition-[width,background-color,border-color] duration-200",
        mobile ? "nd-mobile-sidebar w-full" : "hidden lg:flex",
        !mobile && (collapsed ? "w-20" : "w-60"),
      )}
    >
      {/* Logo */}
      <div
        className={cn(
          "flex h-16 flex-none items-center border-b border-sidebar-border/90 bg-sidebar/95 px-5 backdrop-blur-sm",
          collapsed && !mobile ? "justify-center px-2" : "gap-2.5 px-5",
        )}
      >
        <BrandHomeLink className="flex items-center gap-2.5" markClassName="size-7" onNavigate={onNavigate}>
          {(!collapsed || mobile) && (
            <span className="flex flex-col">
              <span className="text-lg font-semibold leading-tight tracking-tight text-sidebar-foreground">
                NestDesk
              </span>
              <span className="text-[11px] leading-tight text-muted-foreground">
                {portal === "tenant" ? "Tenant Portal" : "Owner Portal"}
              </span>
            </span>
          )}
        </BrandHomeLink>
      </div>

      <TooltipProvider delayDuration={100}>
        <nav
          className={cn(
            "flex flex-1 flex-col space-y-0.5 overflow-y-auto p-3",
            collapsed && !mobile && "items-center",
          )}
        >
          {navItems.map(({ label, href, icon: Icon }) => {
            const showUnverifiedWarning =
              label === "My Profile" && !isPhoneVerified;
            const showPropertyWarning =
              portal === "owner" &&
              label === "My Properties" &&
              Boolean(propertyWarning);
            const isRestricted =
              currentPlan === "free" && !isFreePlanAllowedSidebarHref(href);

            const isActive = pathname === href || pathname.startsWith(href + "/");
            const navLink = (
              <Link
                key={href}
                href={href}
                data-break={["/payments", "/notices", "/profile", "/tenant/maintenance", "/tenant/payments"].includes(href) || undefined}
                aria-label={label}
                onClick={onNavigate}
                className={cn(
                  "relative isolate flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  collapsed && !mobile && "mx-auto w-10 justify-center px-0",
                  isActive
                    ? "text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  isRestricted && "text-muted-foreground",
                )}
                aria-current={isActive ? "page" : undefined}
              >
                {isActive && <Indicator id={mobile ? "sheet-nav" : "sidebar-nav"} className="absolute inset-0 -z-10 rounded-lg bg-sidebar-accent ring-1 ring-inset ring-primary/10" />}
                <div
                  className={cn(
                    "relative flex h-4 w-4 items-center justify-center",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {(showPropertyWarning || showUnverifiedWarning) &&
                  collapsed &&
                  !mobile ? (
                    <span className="absolute -right-4 -top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
                      <AlertCircle className="h-3 w-3" />
                    </span>
                  ) : null}
                </div>
                {(!collapsed || mobile) && (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    {label}
                    {showPropertyWarning ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          {propertyWarning}
                        </TooltipContent>
                      </Tooltip>
                    ) : null}
                    {showUnverifiedWarning ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          Phone number not verified
                        </TooltipContent>
                      </Tooltip>
                    ) : null}
                  </span>
                )}
              </Link>
            );

            if (collapsed && !mobile) {
              return (
                <Tooltip key={href}>
                  <TooltipTrigger asChild>{navLink}</TooltipTrigger>
                  <TooltipContent side="right">
                    {showPropertyWarning
                      ? propertyWarning
                      : showUnverifiedWarning
                        ? "Phone number not verified"
                        : label}
                  </TooltipContent>
                </Tooltip>
              );
            }

            return navLink;
          })}
        </nav>
      </TooltipProvider>
    </aside>
  );
}
