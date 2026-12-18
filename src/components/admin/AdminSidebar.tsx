"use client";

import { BrandMark } from "../layout/BrandMark";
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
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";

export const adminNavItems = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard, exact: true },
  { label: "Owners", href: "/admin/owners", icon: Users },
  { label: "Properties", href: "/admin/properties", icon: Building2 },
  { label: "Payments", href: "/admin/payments", icon: CreditCard },
  { label: "Subscriptions", href: "/admin/subscriptions", icon: BarChart3 },
  { label: "Custom Plans", href: "/admin/planner", icon: Tag },
  { label: "Credits", href: "/admin/credits", icon: Coins },
  { label: "Leads", href: "/admin/leads", icon: TrendingUp },
  { label: "Maintenance", href: "/admin/maintenance", icon: Wrench },
  { label: "Notices", href: "/admin/notices", icon: Megaphone },
  { label: "Audit Logs", href: "/admin/audit", icon: ShieldCheck },
];

interface AdminSidebarProps {
  collapsed?: boolean;
  mobile?: boolean;
  onNavigate?: () => void;
}

export function AdminSidebar({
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
        <Link href="/admin" aria-label="NestDesk" className="flex items-center gap-2.5">
          <BrandMark className="size-7 text-foreground" />
          {(!collapsed || mobile) && (
            <span className="flex flex-col">
              <span className="text-lg font-semibold leading-tight tracking-tight text-sidebar-foreground">
                NestDesk
              </span>
              <span className="text-[11px] leading-tight text-muted-foreground">
                Admin Console
              </span>
            </span>
          )}
        </Link>
      </div>

      <TooltipProvider delayDuration={100}>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {adminNavItems.map(({ label, href, icon: Icon, exact }) => {
            const isActive = exact
              ? pathname === href
              : pathname === href || pathname.startsWith(`${href}/`);

            const navLink = (
              <Link
                key={href}
                href={href}
                data-break={["/admin/payments", "/admin/leads", "/admin/audit"].includes(href) || undefined}
                aria-label={label}
                onClick={onNavigate}
                className={cn(
                  "relative isolate flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  collapsed && !mobile && "justify-center px-2",
                  isActive
                    ? "text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/90 hover:bg-[hsl(var(--sidebar-accent))]/90 hover:text-sidebar-accent-foreground",
                )}
                aria-current={isActive ? "page" : undefined}
              >
                {isActive && <Indicator id={mobile ? "sheet-nav" : "sidebar-nav"} className="absolute inset-0 -z-10 rounded-lg bg-sidebar-accent ring-1 ring-inset ring-primary/10" />}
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

            return navLink;
          })}
        </nav>
      </TooltipProvider>

      {(!collapsed || mobile) && (
        <div className="border-t border-sidebar-border px-4 py-3">
          <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
            Company Admin
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            support@nestdesk.in
          </p>
        </div>
      )}
    </aside>
  );
}
