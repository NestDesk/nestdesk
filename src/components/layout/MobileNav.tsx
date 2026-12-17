"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import { Button } from "../ui/button";
import { Sheet, SheetContent, SheetTrigger } from "../ui/sheet";
import { Sidebar, type PortalType } from "./Sidebar";
import type { OwnerPlan } from "../../lib/subscriptions";

const mobileDestinations = {
  owner: ["/dashboard", "/tenants", "/payments"],
  tenant: ["/tenant/dashboard", "/tenant/payments", "/tenant/notices"],
};

interface MobileNavProps {
  isPhoneVerified?: boolean;
  portal?: PortalType;
  currentPlan?: OwnerPlan;
  propertyWarning?: string | null;
  prefetchRoutes?: boolean;
}

export function MobileNav({
  isPhoneVerified = true,
  portal = "owner",
  currentPlan,
  propertyWarning,
  prefetchRoutes = false,
}: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!prefetchRoutes || process.env.NODE_ENV !== "production") return;
    if (window.matchMedia("(min-width: 768px)").matches) return;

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
  }, [portal, prefetchRoutes, router]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-xl md:hidden" aria-label="Open navigation">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-72 border-none bg-[hsl(var(--sidebar-background))] p-0 shadow-2xl"
        sheetTitle="Main navigation"
        sheetDescription="Open the mobile navigation menu to access dashboard sections"
      >
        <Sidebar
          mobile
          onNavigate={() => setOpen(false)}
          isPhoneVerified={isPhoneVerified}
          portal={portal}
          currentPlan={currentPlan}
          propertyWarning={propertyWarning}
        />
      </SheetContent>
    </Sheet>
  );
}
