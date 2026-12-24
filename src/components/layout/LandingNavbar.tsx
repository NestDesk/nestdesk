import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getPortalAccount } from "../../lib/portal-account";
import { getAuthenticatedUser } from "../../lib/supabase/server";
import { Button } from "../ui/button";
import { LandingAccountMenu } from "./LandingAccountMenu";
import { LandingMobileNav } from "./LandingMobileNav";
import { Navbar, NavbarLogo } from "./Navbar";
import { ThemeToggle } from "./ThemeToggle";

const navLinks = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Video", href: "/#video" },
  { label: "Features", href: "/#features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Request demo", href: "/#request-demo" },
  { label: "Help", href: "/help" },
];

export async function LandingNavbar({ activeHref }: { activeHref?: string }) {
  const user = await getAuthenticatedUser();
  const account = user ? getPortalAccount(user, "NestDesk user") : null;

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
        <Link
          key={href}
          href={href}
          aria-current={activeHref === href ? "page" : undefined}
          className="transition-colors hover:text-foreground aria-[current=page]:text-primary aria-[current=page]:after:![scale:1]"
        >
          {label}
        </Link>
      ))}
      right={
        <>
          <ThemeToggle />
          {account ? (
            <LandingAccountMenu user={account} />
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
