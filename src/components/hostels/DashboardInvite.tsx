"use client";

import { ChevronDown, MessageCircle } from "lucide-react";
import { useBrowserOrigin } from "../../hooks/use-browser-origin";
import { whatsAppInviteUrl, type TenantInvite } from "../../lib/messaging/tenant-invite";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from "../ui/dropdown-menu";

export function DashboardInvite({ invites }: { invites: TenantInvite[] }) {
  const origin = useBrowserOrigin();
  if (!invites.length) return null;

  const label = <><MessageCircle aria-hidden="true" /> Invite via WhatsApp</>;
  if (!origin) return <button className="overview-action" disabled>{label}</button>;

  const [first] = invites;
  if (invites.length === 1) {
    return (
      <a className="overview-action" href={whatsAppInviteUrl(origin, first)} target="_blank"
        rel="noopener noreferrer" aria-label={`Invite via WhatsApp to ${first.name}`}>
        {label}
      </a>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="overview-action">
        {label} <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[min(22rem,var(--radix-dropdown-menu-content-available-height))] w-80 max-w-[calc(100vw-2rem)]">
        <DropdownMenuLabel className="px-3 py-2 text-xs font-medium text-muted-foreground">
          Choose a property to share
        </DropdownMenuLabel>
        {invites.map((invite) => (
          <DropdownMenuItem key={invite.token} asChild>
            <a href={whatsAppInviteUrl(origin, invite)} target="_blank" rel="noopener noreferrer">
              <div className="min-w-0 space-y-1 break-words">
                <p className="font-medium">{invite.name}</p>
                <p className="text-xs text-muted-foreground">{invite.address}</p>
                {invite.code && <p className="font-mono text-xs text-primary">{invite.code}</p>}
              </div>
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
