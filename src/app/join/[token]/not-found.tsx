import Link from "next/link";
import { AccountFrame } from "../../../components/auth/AccountFrame";
import { Button } from "../../../components/ui/button";

export default function InvitationUnavailable() {
  return (
    <AccountFrame mode="tenant">
      <div className="account-heading">
        <h1>Invitation unavailable</h1>
        <p>This link may have expired, or the property may not be accepting registrations. Ask your owner for a current code or invite.</p>
      </div>
      <Button asChild className="h-12 w-full"><Link href="/join">Enter property code</Link></Button>
      <p className="account-footer">Already registered? <Link href="/login">Sign in</Link></p>
    </AccountFrame>
  );
}
