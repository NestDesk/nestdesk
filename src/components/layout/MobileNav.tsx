"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import { Button } from "../ui/button";
import { Sheet, SheetContent, SheetTrigger } from "../ui/sheet";
import { AdminSidebar } from "../admin/AdminSidebar";
import { Sidebar, type PortalType } from "./Sidebar";
import type { OwnerPlan } from "../../lib/subscriptions";

const mobileDestinations = {
  owner: ["/dashboard", "/tenants", "/payments"],
  tenant: ["/tenant/dashboard", "/tenant/payments", "/tenant/notices"],
};

interface MobileNavProps {
  isPhoneVerified?: boolean;
  portal: PortalType | "admin";
  currentPlan?: OwnerPlan;
  propertyWarning?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  indicator: ReactNode;
}

export function MobileNav({
  isPhoneVerified = true,
  portal,
  currentPlan,
  propertyWarning,
  open,
  onOpenChange,
  indicator,
}: MobileNavProps) {
  const router = useRouter();

  useEffect(() => {
    if (portal === "admin" || process.env.NODE_ENV !== "production") return;
    if (window.matchMedia("(min-width: 1024px)").matches) return;

    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (connection?.saveData || /2g$/.test(connection?.effectiveType ?? "")) return;

    const timeout = window.setTimeout(() => {
      const currentPath = window.location.pathname;
      for (const href of mobileDestinations[portal]) {
        if (href !== currentPath) router.prefetch(href);
      }
    }, 1200);

    return () => window.clearTimeout(timeout);
  }, [portal, router]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="nd-more lg:hidden"
          aria-label="Open navigation"
          data-active={Boolean(indicator)}
        >
          {indicator}
          <Menu className="h-5 w-5" />
          Menu
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-72 border-none bg-[hsl(var(--sidebar-background))] p-0 shadow-2xl"
        sheetTitle={portal === "admin" ? "Admin navigation" : "Main navigation"}
        sheetDescription="Open the mobile navigation menu to access dashboard sections"
      >
        {portal === "admin" ? (
          <AdminSidebar mobile onNavigate={() => onOpenChange(false)} />
        ) : (
          <Sidebar
            mobile
            onNavigate={() => onOpenChange(false)}
            isPhoneVerified={isPhoneVerified}
            portal={portal}
            currentPlan={currentPlan}
            propertyWarning={propertyWarning}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
