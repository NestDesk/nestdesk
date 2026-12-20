"use client";

import { QRCodeSVG } from "qrcode.react";
import { useBrowserOrigin } from "../../hooks/use-browser-origin";
import { tenantJoinUrl } from "../../lib/messaging/tenant-invite";

export function TenantInviteQr({ token }: { token: string }) {
  const origin = useBrowserOrigin();
  return (
    <div className="mx-auto mt-4 aspect-square w-full max-w-56 overflow-hidden rounded-xl border bg-white">
      {origin && (
        <QRCodeSVG value={tenantJoinUrl(origin, token)} size={224} marginSize={4} level="M"
          className="h-auto w-full" title="Scan to join this property on NestDesk" />
      )}
    </div>
  );
}
