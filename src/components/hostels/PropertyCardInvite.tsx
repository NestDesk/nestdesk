"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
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
  const [joinUrl, setJoinUrl] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    setJoinUrl(`${window.location.origin}/join/${joinToken}`);
  }, [joinToken]);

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
    if (!svgRef.current || !joinUrl) return;

    let jsPDF: typeof import("jspdf").jsPDF;
    try {
      ({ jsPDF } = await import("jspdf"));
    } catch {
      toast.error("Could not load the PDF download. Please try again.");
      return;
    }

    if (!svgRef.current) return;
    const svg = svgRef.current;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    const size = 512;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    img.onload = () => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(url);

      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 36;
      const qrImage = canvas.toDataURL("image/png");
      const safeName = propertyName.trim() || "Property";

      pdf.setFillColor(248, 250, 252);
      pdf.rect(0, 0, pageWidth, pdf.internal.pageSize.getHeight(), "F");
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(18);
      pdf.text(`Join ${safeName}`, margin, 52);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.text("Tenants can use the QR code and steps below to join this property and create their account.", margin, 78, { maxWidth: pageWidth - margin * 2 });

      pdf.setDrawColor(226, 232, 240);
      pdf.roundedRect(margin, 96, pageWidth - margin * 2, 260, 12, 12, "S");

      if (propertyCode) {
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(11);
        pdf.text("Property code:", margin + 36, 120);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(13);
        pdf.text(propertyCode, margin + 36, 138);
      }

      const qrX = margin + (pageWidth - margin * 2 - 140) / 2;
      pdf.addImage(qrImage, "PNG", qrX, 160, 140, 140);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("How tenants can join", margin + 36, 388);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      const instructions = [
        "1. Open the www.nestdesk.in/join link or scan the QR code with a phone camera.",
        "2. Enter the property code if asked, or continue with the invite link.",
        "3. Fill in the tenant details and create a password to complete account setup.",
        "4. Once registered, the tenant can sign in and view their account and property details.",
        "5. Please upload your Aadhaar card and any alternate ID proof for verification.",
        "6. Tenants can also see payment history, download receipts, and manage their profile.",
        "7. Tenants can raise maintenance requests and view their status.",
        "8. Tenants can view any notices published by the property management.",
      ];  
      instructions.forEach((line, index) => {
        pdf.text(line, margin + 36, 422 + index * 18, { maxWidth: pageWidth - margin * 2 - 36 });
      });

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(`Join link: ${joinUrl}`, margin, 320, { maxWidth: pageWidth - margin * 2 });
      pdf.save(`${safeName.replace(/\s+/g, "-").toLowerCase()}-join-guide.pdf`);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast.error("Could not load the QR image.");
    };
    img.src = url;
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
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Invite link</p>
              <p className="truncate text-sm" title={joinUrl}>{joinUrl}</p>
            </div>
            <Button type="button" size="sm" variant="ghost" onClick={copyLink} disabled={!joinUrl} aria-label="Copy invite link">
              {linkCopied ? <Check /> : <Copy />}{linkCopied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={downloadQr} disabled={!joinUrl}>
          <Download aria-hidden="true" /> Download QR guide (PDF)
        </Button>
      </DialogContent>
    </Dialog>
  );
}
