import { CheckCircle2 } from "lucide-react";

/** Standard green "verified" pill shown next to phone/email verification controls. */
export function VerifiedBadge({ label }: { label: string }) {
  return (
    <span className="verified-pill">
      <CheckCircle2 className="h-4 w-4" />
      {label}
    </span>
  );
}
