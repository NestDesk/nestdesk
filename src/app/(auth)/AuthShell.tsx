"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { AccountFrame } from "../../components/auth/AccountFrame";
import { Button } from "../../components/ui/button";
import { ThemeToggle } from "../../components/layout/ThemeToggle";
import { Navbar, NavbarLogo } from "../../components/layout/Navbar";

export default function AuthShell({ children }: { children: React.ReactNode }) {
  const page = useSelectedLayoutSegment();
  if (page === "login" || page === "register") {
    return <AccountFrame mode={page === "login" ? "login" : "owner"}>{children}</AccountFrame>;
  }

  return (
    <div className="auth-layout flex min-h-dvh flex-col">
      {/* Navbar */}
      <Navbar
        left={<NavbarLogo />}
        right={
          <>
            <ThemeToggle />
            <Button asChild variant="outline" className="hidden rounded-lg sm:inline-flex">
              <Link href="/login">Sign in</Link>
            </Button>
          </>
        }
      />

      <main className="auth-main">
        <div className="auth-form">{children}</div>
      </main>
    </div>
  );
}
