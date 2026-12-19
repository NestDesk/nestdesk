import type { Metadata } from "next";

import Link from "next/link";
import { Button } from "../../components/ui/button";
import { ThemeToggle } from "../../components/layout/ThemeToggle";
import { Navbar, NavbarLogo } from "../../components/layout/Navbar";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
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
