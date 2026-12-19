import type { ReactNode } from "react";
import { NavbarLogo } from "../layout/Navbar";
import { ThemeToggle } from "../layout/ThemeToggle";
import { ResidenceScene } from "../profile/ResidenceScene";
import { Skeleton } from "../ui/skeleton";
import "./account.css";

const introductions = {
  login: (
    <>
      <h2>Your property, <span>in one place.</span></h2>
      <p>Keep up with rent, maintenance and property notices, whether you manage a property or live in one.</p>
    </>
  ),
  owner: (
    <>
      <h2>Stay on top of <span>every property.</span></h2>
      <p>See which rooms are available, track rent and respond to tenant requests from one dashboard.</p>
    </>
  ),
  tenant: (
    <>
      <h2>Make yourself <span>at home.</span></h2>
      <p>Join your property to view rent receipts, get updates and request maintenance.</p>
    </>
  ),
};

export function AccountFrame({ mode, aside, children }: {
  mode: keyof typeof introductions;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="account-page">
      <div className="account-shell">
        <div className="account-cover">
          <header>
            <NavbarLogo />
            <ThemeToggle />
          </header>
          <div className="account-story">{aside ?? introductions[mode]}</div>
          <div className="account-illustration"><ResidenceScene /></div>
        </div>
        <div className="account-panel">
          <div className="account-content">{children}</div>
        </div>
      </div>
    </main>
  );
}

export function AccountLoading() {
  return (
    <div role="status" aria-label="Loading account form" className="space-y-5">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-4/5" />
      {[0, 1].map((i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11" />
        </div>
      ))}
      <Skeleton className="h-12" />
    </div>
  );
}
