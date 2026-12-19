"use client";

import Link from "next/link";
import { AccountFrame } from "../../../components/auth/AccountFrame";
import { Button } from "../../../components/ui/button";

export default function InvitationError({ reset }: { reset: () => void }) {
  return (
    <AccountFrame mode="tenant">
      <div className="account-heading">
        <h1>Couldn’t load your invitation</h1>
        <p role="alert">Check your connection and try again.</p>
      </div>
      <Button onClick={reset} className="h-12 w-full">Try again</Button>
      <p className="account-footer"><Link href="/join">Enter property code</Link></p>
    </AccountFrame>
  );
}
