"use client";

import { useState } from "react";
import Link from "next/link";
import { BrandMark } from "./BrandMark";
import { Menu, X } from "lucide-react";
import { Button } from "../ui/button";
import { Sheet, SheetContent, SheetTrigger } from "../ui/sheet";
import type { LandingAccountUser } from "./LandingAccountMenu";

export function LandingMobileNav({ user, navLinks }: {
  user: LandingAccountUser | null;
  navLinks: { label: string; href: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setOpen(false);
      window.location.replace("/");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-xl lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-72 px-0 pb-6 pt-0"
        sheetTitle="Landing page navigation"
        sheetDescription="Open the landing page menu to navigate to features, pricing, help, and other sections"

      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <Link
            href="/"
            className="flex items-center gap-2.5"
            onClick={() => setOpen(false)}
          >
            <BrandMark />
            <span className="text-lg font-bold text-foreground">NestDesk</span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-xl"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Nav links */}
        <nav className="mt-4 flex flex-col gap-1 px-3">
          {navLinks.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className="rounded-xl px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              {label}
            </a>
          ))}
        </nav>

        {/* CTA */}
        <div className="mt-6 flex flex-col gap-3 px-5">
          {user ? (
            <>
              <Button asChild className="w-full">
                <Link href="/dashboard" onClick={() => setOpen(false)}>My Account</Link>
              </Button>
              <Button
                variant="ghost"
                className="w-full rounded-xl text-red-500 hover:text-red-500"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? "Logging out..." : "Logout"}
              </Button>
            </>
          ) : (
            <Button asChild className="w-full">
                <Link href="/login" onClick={() => setOpen(false)}>Sign in</Link>
              </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
