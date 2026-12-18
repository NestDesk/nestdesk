import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getAuthenticatedUser } from "../../lib/supabase/server";
import { Button } from "../ui/button";
import { LandingAccountMenu, type LandingAccountUser } from "./LandingAccountMenu";
import { LandingMobileNav } from "./LandingMobileNav";
import { Navbar, NavbarLogo } from "./Navbar";
import { ThemeToggle } from "./ThemeToggle";

const navLinks = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Video", href: "/#video" },
  { label: "Features", href: "/#features" },
  { label: "Pricing", href: "/#pricing" },
  { label: "Help", href: "/help" },
];

export async function LandingNavbar() {
  const user = await getAuthenticatedUser();
  const account: LandingAccountUser | null = user
    ? {
        fullName:
          (user.user_metadata?.full_name as string | undefined)?.trim() ||
          user.email?.split("@")[0] ||
          "Owner",
        email: user.email ?? "",
        avatarUrl: (user.user_metadata?.avatar_url as string | undefined)?.trim() || null,
      }
    : null;

  return (
    <Navbar
      className="landing-navbar"
      left={
        <>
          <LandingMobileNav user={account} navLinks={navLinks} />
          <NavbarLogo />
        </>
      }
      center={navLinks.map(({ href, label }) => (
        <Link key={href} href={href} className="transition-colors hover:text-foreground">
          {label}
        </Link>
      ))}
      right={
        <>
          <ThemeToggle />
          {account ? (
            <div className="hidden sm:block">
              <LandingAccountMenu user={account} />
            </div>
          ) : (
            <Button asChild variant="outline" className="h-10 rounded-lg border-border px-4">
              <Link href="/login">
                Sign in <ArrowUpRight />
              </Link>
            </Button>
          )}
        </>
      }
    />
  );
}
