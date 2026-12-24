"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { startTransition, useOptimistic, useState } from "react";
import type { AdminPermission } from "../../lib/admin/permissions";
import { adminNavItems } from "../admin/AdminSidebar";
import { Indicator } from "../ui/motion";
import { MobileNav } from "./MobileNav";
import { ownerNavItems, tenantNavItems, type PortalType } from "./Sidebar";
import type { OwnerPlan } from "../../lib/subscriptions";

const destinations = {
  owner: ownerNavItems.filter((item) => ["/dashboard", "/tenants", "/payments"].includes(item.href)),
  tenant: tenantNavItems.slice(0, 3),
  admin: adminNavItems,
};

export function BottomBar({
  portal,
  ...options
}: {
  permissions?: readonly AdminPermission[];
  portal: PortalType | "admin";
  isPhoneVerified?: boolean;
  currentPlan?: OwnerPlan;
  propertyWarning?: string | null;
}) {
  const pathname = usePathname();
  const [pendingPath, selectPath] = useOptimistic(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const tabs = portal === "admin" ? adminNavItems.filter(item => options.permissions?.includes(item.permission)).slice(0, 3) : destinations[portal];
  const activeTab = menuOpen ? undefined : tabs.find((item) => item.href === pendingPath);
  const indicator = (
    <Indicator id="mobile-dock" className="absolute inset-0 -z-10 rounded-[inherit] bg-[var(--island-active)]" />
  );

  return (
    <nav aria-label="Quick navigation" className="nd-dock grid grid-cols-4 lg:hidden" style={tabs.length < 3 ? { gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0,1fr))` } : undefined}>
      {tabs.map(({ label, icon: Icon, href }) => (
        <Link
          key={href}
          href={href}
          prefetch={false}
          onNavigate={() => startTransition(() => selectPath(href))}
          data-active={activeTab?.href === href}
          aria-current={pathname === href ? "page" : undefined}
        >
          {activeTab?.href === href && indicator}
          <Icon aria-hidden="true" className="size-5" />
          {label}
        </Link>
      ))}
      <MobileNav
        portal={portal}
        tabs={tabs}
        {...options}
        open={menuOpen}
        onOpenChange={setMenuOpen}
        indicator={!activeTab && indicator}
      />
    </nav>
  );
}
