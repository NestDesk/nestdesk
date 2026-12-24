"use client";

import { BrandHomeLink } from "../layout/BrandHomeLink";
import { Indicator } from "../ui/motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "../../lib/utils";
import {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  TrendingUp,
  Megaphone,
  Wrench,
  ShieldCheck,
  Coins,
  BarChart3,
  Tag,
  Inbox,
  Activity,
  UserRound,
  KeyRound,
  ChartNoAxesCombined,
  type LucideIcon,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";

import type { AdminPermission } from "../../lib/admin/permissions";

export const adminNavItems: {
  label: string;
  href: string;
  icon: LucideIcon;
  group: string;
  permission: AdminPermission;
}[] = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard, group: "Workspace", permission: "overview" },
  { label: "Inbox", href: "/admin/inbox", icon: Inbox, group: "Workspace", permission: "inbox" },
  { label: "Owners", href: "/admin/owners", icon: Users, group: "Customers", permission: "customers" },
  { label: "Tenants", href: "/admin/tenants", icon: UserRound, group: "Customers", permission: "customers" },
  {
    label: "Properties",
    href: "/admin/properties",
    icon: Building2,
    group: "Customers",
    permission: "customers",
  },
  {
    label: "Activation",
    href: "/admin/growth",
    icon: ChartNoAxesCombined,
    group: "Growth",
    permission: "leads",
  },
  { label: "Leads", href: "/admin/leads", icon: TrendingUp, group: "Growth", permission: "leads" },
  {
    label: "Subscriptions",
    href: "/admin/subscriptions",
    icon: BarChart3,
    group: "Company billing",
    permission: "billing",
  },
  { label: "Custom plans", href: "/admin/planner", icon: Tag, group: "Company billing", permission: "plans" },
  { label: "Credits", href: "/admin/credits", icon: Coins, group: "Company billing", permission: "credits" },
  {
    label: "Rent & receipts",
    href: "/admin/payments",
    icon: CreditCard,
    group: "Property operations",
    permission: "operations",
  },
  {
    label: "Maintenance",
    href: "/admin/maintenance",
    icon: Wrench,
    group: "Property operations",
    permission: "operations",
  },
  {
    label: "Notices",
    href: "/admin/notices",
    icon: Megaphone,
    group: "Property operations",
    permission: "operations",
  },
  {
    label: "System health",
    href: "/admin/health",
    icon: Activity,
    group: "Platform",
    permission: "operations",
  },
  { label: "Team & access", href: "/admin/access", icon: KeyRound, group: "Platform", permission: "access" },
  { label: "Audit trail", href: "/admin/audit", icon: ShieldCheck, group: "Platform", permission: "audit" },
];

interface AdminSidebarProps {
  permissions: readonly AdminPermission[];
  collapsed?: boolean;
  mobile?: boolean;
  onNavigate?: () => void;
}

export function AdminSidebar({
  permissions,
  collapsed = false,
  mobile = false,
  onNavigate,
}: AdminSidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "sidebar-surface relative z-30 flex h-full flex-col overflow-hidden border-r shadow-[inset_-1px_0_0_hsl(var(--sidebar-border)/0.65)] transition-[width,background-color,border-color] duration-200",
        mobile ? "nd-mobile-sidebar w-full" : "hidden lg:flex",
        !mobile && (collapsed ? "w-20" : "w-60"),
      )}
    >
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
              <span className="text-[11px] leading-tight text-muted-foreground">Admin Console</span>
            </span>
          )}
        </BrandHomeLink>
      </div>

      <TooltipProvider delayDuration={100}>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {adminNavItems
            .filter((item) => permissions.includes(item.permission))
            .map(({ label, href, icon: Icon, group }, index, items) => {
              const isActive =
                href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

              const navLink = (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  aria-label={label}
                  onClick={onNavigate}
                  className={cn(
                    "relative isolate flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                    collapsed && !mobile && "justify-center px-2",
                    isActive
                      ? "text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/90 hover:bg-[hsl(var(--sidebar-accent))]/90 hover:text-sidebar-accent-foreground",
                  )}
                  aria-current={isActive ? "page" : undefined}
                >
                  {isActive && (
                    <Indicator
                      id={mobile ? "sheet-nav" : "sidebar-nav"}
                      className="absolute inset-0 -z-10 rounded-lg bg-sidebar-accent ring-1 ring-inset ring-primary/10"
                    />
                  )}
                  <Icon className="h-4 w-4 shrink-0" />
                  {(!collapsed || mobile) && <span>{label}</span>}
                </Link>
              );

              if (collapsed && !mobile) {
                return (
                  <Tooltip key={href}>
                    <TooltipTrigger asChild>{navLink}</TooltipTrigger>
                    <TooltipContent side="right">{label}</TooltipContent>
                  </Tooltip>
                );
              }

              return (
                <div key={href}>
                  {items[index - 1]?.group !== group && (
                    <div className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      {group}
                    </div>
                  )}
                  {navLink}
                </div>
              );
            })}
        </nav>
      </TooltipProvider>
    </aside>
  );
}
