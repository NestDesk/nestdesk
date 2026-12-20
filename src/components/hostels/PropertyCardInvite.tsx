"use client";

import { useRef, useState } from "react";
import { Check, Copy, Download, ExternalLink, Loader2, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { useBrowserOrigin } from "../../hooks/use-browser-origin";
import { tenantJoinUrl } from "../../lib/messaging/tenant-invite";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog";

type Props = {
  joinToken: string;
  propertyCode?: string;
  propertyName: string;
};

export function PropertyCardInvite({
  joinToken,
  propertyCode,
  propertyName,
}: Props) {
  const origin = useBrowserOrigin();
  const joinUrl = origin ? tenantJoinUrl(origin, joinToken) : "";
  const [linkCopied, setLinkCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  async function copyLink() {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setLinkCopied(true);
      toast.success("Invite link copied.");
      setTimeout(() => setLinkCopied(false), 2500);
    } catch {
      toast.error("Could not copy.");
    }
  }

  async function copyCode() {
    if (!propertyCode) return;
    try {
      await navigator.clipboard.writeText(propertyCode);
      setCodeCopied(true);
      toast.success("Property code copied.");
      setTimeout(() => setCodeCopied(false), 2500);
    } catch {
      toast.error("Could not copy.");
    }
  }

  async function downloadQr() {
    const svg = svgRef.current;
    if (!svg || !joinUrl || downloading) return;
    setDownloading(true);
    try {
      const { downloadTenantGuide } = await import("../../lib/tenant-join-guide");
      await downloadTenantGuide({ svg, joinUrl, propertyCode, propertyName });
    } catch {
      toast.error("Could not create the QR guide. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" aria-label={`Invite tenants to ${propertyName}`}>
          <QrCode aria-hidden="true" /> Invite tenants
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm grid-cols-[minmax(0,1fr)]">
        <DialogHeader>
          <DialogTitle>Invite tenants</DialogTitle>
          <DialogDescription className="break-words">{propertyName}</DialogDescription>
        </DialogHeader>
        {joinUrl && (
          <div className="mx-auto rounded-xl border bg-white p-1">
            <QRCodeSVG ref={svgRef} value={joinUrl} size={176} marginSize={4} level="M" title="Tenant sign-up QR code" />
          </div>
        )}
        <div className="divide-y rounded-xl border px-3">
          {propertyCode && (
            <div className="flex items-center justify-between gap-2 py-2.5">
              <div>
                <p className="text-xs text-muted-foreground">Property code</p>
                <p className="break-all font-mono text-sm font-semibold tracking-wider">{propertyCode}</p>
              </div>
              <Button type="button" size="sm" variant="ghost" onClick={copyCode} aria-label="Copy property code">
                {codeCopied ? <Check /> : <Copy />}{codeCopied ? "Copied" : "Copy"}
              </Button>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 py-2.5">
            {joinUrl && (
              <Button asChild size="sm" variant="link" className="px-0">
                <a href={joinUrl} target="_blank" rel="noopener noreferrer">
                  Open invite <ExternalLink aria-hidden="true" />
                </a>
              </Button>
            )}
            <Button type="button" size="sm" variant="ghost" onClick={copyLink} disabled={!joinUrl} aria-label="Copy invite link">
              {linkCopied ? <Check /> : <Copy />}{linkCopied ? "Copied" : "Copy link"}
            </Button>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={downloadQr} disabled={!joinUrl || downloading}>
          {downloading ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
          {downloading ? "Preparing PDF…" : "Download QR guide (PDF)"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
