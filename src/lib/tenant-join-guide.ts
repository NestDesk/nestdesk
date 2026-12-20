import { jsPDF } from "jspdf";
import { isPropertyCode } from "./property-code";

type TenantGuide = {
  svg: SVGSVGElement;
  joinUrl: string;
  propertyName: string;
  propertyCode?: string;
};

const ink = "#142C2B";
const teal = "#056B5C";
const muted = "#475F5C";
const rule = "#CEE1DC";
const steps = [
  ["Confirm your property", "Check the name and address, then tap “Create tenant account”."],
  ["Enter your details", "Verify your phone number using the code you receive on WhatsApp."],
  ["Upload your government ID", "Add clear photos of the front and back of your ID."],
  ["Create your account", "Verify your email, set a password, give consent and tap “Create account”."],
];

// Keep the on-screen QR's four-module quiet zone and align every module to
// whole pixels at print resolution, independent of the device pixel ratio.
async function printQr(svg: SVGSVGElement) {
  const modules = svg.viewBox.baseVal.width;
  const size = modules * Math.ceil(1200 / modules);
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("width", String(size));
  copy.setAttribute("height", String(size));
  const image = new Image();
  const xml = new XMLSerializer().serializeToString(copy);
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not render the QR code.");
  ctx.drawImage(image, 0, 0);
  return canvas;
}

// The PDF's built-in font can't shape Indian scripts. Use browser text only
// for those names, leaving the rest of the guide selectable and searchable.
function drawName(pdf: jsPDF, name: string, center: number, width: number) {
  const baseline = 157;
  if (/^[\x20-\x7e]+$/.test(name)) {
    pdf.setFont("helvetica", "bold").setTextColor(teal);
    for (let size = 23; size >= 10; size--) {
      const lines: string[] = pdf.setFontSize(size).splitTextToSize(name, width);
      if (lines.length * size > 42 && size > 10) continue;
      pdf.text(lines, center, baseline, { align: "center", lineHeightFactor: 1.25 });
      return baseline + (lines.length - 1) * size * 1.25;
    }
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not render the property name.");
  let size = 20;
  let lines: string[];
  do {
    ctx.font = `bold ${size}px sans-serif`;
    lines = [];
    let line = "";
    for (const word of name.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
    if (lines.length * size <= 42 || size <= 10) break;
    size--;
  } while (true);

  const height = size * 1.45;
  canvas.width = Math.ceil(width * 4);
  canvas.height = Math.ceil(height * lines.length * 4);
  ctx.scale(4, 4);
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = teal;
  lines.forEach((line, i) => ctx.fillText(line, width / 2, size + i * height, width));
  pdf.addImage(canvas, "PNG", center - width / 2, baseline - size, width, height * lines.length);
  return baseline + (lines.length - 1) * height;
}

export async function downloadTenantGuide({ svg, joinUrl, propertyName, propertyCode }: TenantGuide) {
  const qr = await printQr(svg);
  const name = propertyName.trim().replace(/\s+/g, " ") || "Your property";
  const pdf = new jsPDF({ format: "a4", unit: "pt", compress: true });
  pdf.setProperties({ title: `Join ${name}`, subject: "Tenant registration guide", author: "NestDesk" });
  const center = pdf.internal.pageSize.getWidth() / 2;
  const left = 34;
  const right = center * 2 - left;
  const width = right - left;

  function font(size: number, color = ink, bold = false) {
    return pdf.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(color);
  }

  // NestDesk wordmark, drawn as vectors for sharp printing.
  pdf.setFillColor("#17171F");
  pdf.lines([[6.64, -20.8], [5.28, 0], [-6.64, 20.8]], left, 50, [1, 1], "F", true);
  pdf.lines([[5.28, 0], [8.96, 20.8], [-5.28, 0]], left + 6.64, 29.2, [1, 1], "F", true);
  pdf.setFillColor("#19AB8E").lines([[6.64, -20.8], [5.28, 0], [-6.64, 20.8]], left + 15.6, 50, [1, 1], "F", true);
  font(19, "#17171F", true).text("NestDesk", left + 34, 46);
  const heading = "TENANT REGISTRATION";
  const tracking = 1.2;
  font(10, muted, true).text(heading, right - tracking * (heading.length - 1), 43,
    { align: "right", charSpace: tracking });

  pdf.setFillColor("#EAF7F2").roundedRect(left, 70, width, 396, 18, 18, "F");
  font(40, ink, true).text("Scan to join", center, 119, { align: "center" });
  const nameBottom = drawName(pdf, name, center, width - 36);
  const qrTop = nameBottom + 20;
  const qrSize = 426 - qrTop;
  const qrLeft = center - qrSize / 2;
  const qrCenter = qrTop + qrSize / 2;

  // Scan marks sit outside the QR's clear white border.
  pdf.setFillColor("#FFFFFF").roundedRect(qrLeft - 4, qrTop - 4, qrSize + 8, qrSize + 8, 12, 12, "F");
  pdf.setDrawColor(teal).setLineWidth(3).setLineCap("round");
  for (const dx of [-1, 1]) {
    for (const dy of [-1, 1]) {
      const x = center + dx * (qrSize / 2 + 4);
      const y = qrCenter + dy * (qrSize / 2 + 4);
      pdf.lines([[dx * 18, 0], [dx * 7, 0, dx * 12, -dy * 5, dx * 12, -dy * 12], [0, -dy * 18]],
        x - dx * 30, y, [1, 1], "S");
    }
  }
  pdf.addImage(qr, "PNG", qrLeft, qrTop, qrSize, qrSize);
  pdf.link(qrLeft, qrTop, qrSize, qrSize, { url: joinUrl });
  font(12, muted).text("Use your phone camera or tap the QR code to open your invite.", center, 451, { align: "center" });

  const manual = new URL("/join", joinUrl);
  if (propertyCode && isPropertyCode(propertyCode)) {
    font(12, muted).text("Can't scan? Visit", left + 16, 493);
    pdf.text("Enter this property code", center + 24, 493);
    const address = `${manual.host}/join`;
    font(18, teal, true);
    pdf.setFontSize(Math.min(18, 18 * (width / 2 - 32) / pdf.getTextWidth(address)));
    pdf.textWithLink(address, left + 16, 519, { url: manual.href });
    pdf.setFont("courier", "bold").setFontSize(22).setTextColor(ink)
      .text(propertyCode.trim().toUpperCase(), center + 24, 519);
    pdf.setDrawColor(rule).setLineWidth(1).line(center, 486, center, 523);
  } else {
    font(12, muted).text("Can't scan? Open this invite link", center, 492, { align: "center" });
    font(12, teal, true);
    const linkWidth = pdf.getTextWidth(joinUrl);
    const available = width - 24;
    // Prefer one line, but allow two for longer domains and legacy tokens.
    const scale = Math.min(1, available / linkWidth);
    pdf.setFontSize(12 * (scale >= .85 ? scale : Math.min(1, scale * 1.9)));
    const lines: string[] = pdf.splitTextToSize(joinUrl, available);
    pdf.text(lines, center, lines.length > 1 ? 510 : 517, { align: "center" });
    pdf.link(left, 497, width, 32, { url: joinUrl });
  }

  pdf.setDrawColor(rule).setLineWidth(1).line(left, 543, right, 543);
  font(19, ink, true).text("Complete your registration", left, 575);
  steps.forEach(([title, detail], index) => {
    const y = 606 + index * 46;
    pdf.setFillColor(teal).circle(left + 13, y + 3, 12.5, "F");
    font(12, "#FFFFFF", true).text(String(index + 1), left + 13, y + 7, { align: "center" });
    font(13, ink, true).text(title, left + 38, y);
    font(12, muted).text(detail, left + 38, y + 17, { maxWidth: width - 38 });
  });

  pdf.setDrawColor(rule).line(left, 783, right, 783);
  font(11, muted).text("Your property owner will review your registration.", left, 806);
  font(11, teal, true).textWithLink("Already registered? Sign in", right, 806,
    { align: "right", url: new URL("/login", joinUrl).href });

  const file = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "").trim().replace(/\s+/g, "-").toLowerCase();
  await pdf.save(`${file || "property"}-join-guide.pdf`, { returnPromise: true });
}
