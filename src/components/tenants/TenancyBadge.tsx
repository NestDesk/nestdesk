import { CircleCheck, CircleX, Clock, LogOut } from "lucide-react";
import { Badge } from "../ui/badge";
import type { TenantStatus } from "./tenant-types";

const states = {
  active: { label: "Active", variant: "success", icon: CircleCheck },
  pending: { label: "Pending approval", variant: "warning", icon: Clock },
  rejected: { label: "Rejected", variant: "destructive", icon: CircleX },
  moved_out: { label: "Moved out", variant: "secondary", icon: LogOut },
} as const;

export function TenancyBadge({ status }: { status: string }) {
  const { label, variant, icon: Icon } = states[status as TenantStatus] ?? states.pending;
  return (
    <Badge variant={variant} className="shrink-0 gap-1.5 font-medium">
      <Icon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">Tenancy status: </span>{label}
    </Badge>
  );
}
