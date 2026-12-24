import { jsPDF } from "jspdf";
import type { TenantProfileDetail } from "../components/tenants/tenant-types";
import { formatDateInIndia } from "./date";
import type { UploadDocType } from "./image-upload";

const ink = "#172F37";
const teal = "#066D60";
const muted = "#526972";
const rule = "#CFDEDE";
const mint = "#EAF6F2";
const formTitle = "Tenant application form";
const currency = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const statusColors = {
  active: [teal, mint],
  pending: ["#875107", "#FFF3D9"],
  moved_out: [muted, "#EFF3F6"],
  rejected: ["#9B3340", "#FCECEF"],
};

type ApplicationImage = { data: string; width: number; height: number };
type ApplicationImages = Partial<Record<UploadDocType, ApplicationImage>>;
type Field = [label: string, value: string | null];

const documents: { type: UploadDocType; label: string }[] = [
  { type: "profile_photo", label: "Profile photo" },
  { type: "govt_id_front", label: "Government ID - front" },
  { type: "govt_id_back", label: "Government ID - back" },
  { type: "alternate_id", label: "Additional ID" },
];

function displayLabel(value: string | null) {
  return (value ?? "").replaceAll("_", " ").replace(/^[a-z]/, (letter) => letter.toUpperCase());
}

function amount(value: number | null) {
  return value == null ? null : `INR ${currency.format(value)}`;
}

export function createTenantApplicationPdf(
  tenant: TenantProfileDetail,
  terms: string | null,
  images: ApplicationImages = {},
) {
  const pdf = new jsPDF({ format: "a4", unit: "pt", compress: true });
  const left = 38;
  const right = pdf.internal.pageSize.getWidth() - left;
  const bottom = pdf.internal.pageSize.getHeight() - 72;
  const width = right - left;
  const property = tenant.hostel_name.trim().replace(/\s+/g, " ");
  const reference = `ND-${tenant.id.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
  const attached = documents.flatMap(({ type, label }) => {
    const image = images[type];
    return type !== "profile_photo" && image ? [{ label, image }] : [];
  });
  let y = 0;

  pdf.setProperties({ title: `${property} - ${formTitle}`, subject: reference, author: "NestDesk" });

  function font(size: number, color = ink, bold = false) {
    return pdf.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(color);
  }

  // Browser text rendering preserves scripts that the standard PDF fonts cannot shape.
  function canvasContext() {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not render text for the application.");
    return { canvas, context };
  }

  function canvasFont() {
    return `${pdf.getFont().fontStyle} ${pdf.getFontSize()}px sans-serif`;
  }

  function wrap(value: string, maxWidth: number): string[] {
    if (!/[^\x20-\x7e]/.test(value)) return pdf.splitTextToSize(value, maxWidth);
    const { context } = canvasContext();
    context.font = canvasFont();
    const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value);
    const lines: string[] = [];
    let line = "";
    let lastSpace = -1;
    for (const { segment } of segments) {
      while (line && context.measureText(line + segment).width > maxWidth) {
        if (lastSpace > 0) {
          lines.push(line.slice(0, lastSpace));
          line = line.slice(lastSpace + 1);
        } else {
          lines.push(line);
          line = "";
        }
        lastSpace = line.lastIndexOf(" ");
      }
      line += segment;
      if (segment === " ") lastSpace = line.length - 1;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }

  function text(value: string, x: number, baseline: number, maxWidth: number) {
    if (!value) return;
    if (!/[^\x20-\x7e]/.test(value)) {
      pdf.text(value, x, baseline);
      return;
    }
    const { canvas, context } = canvasContext();
    const size = pdf.getFontSize();
    canvas.width = Math.ceil(maxWidth * 3);
    canvas.height = Math.ceil(size * 1.8 * 3);
    context.scale(3, 3);
    context.font = canvasFont();
    context.fillStyle = pdf.getTextColor();
    context.fillText(value, 0, size * 1.25, maxWidth);
    pdf.addImage(canvas, "PNG", x, baseline - size * 1.25, canvas.width / 3, canvas.height / 3);
  }

  function label(value: string, x: number, baseline: number) {
    font(8, muted, true).text(value.toUpperCase(), x, baseline, { charSpace: 0.55 });
  }

  function page(title: string, continued = false) {
    const first = y === 0;
    if (!first) pdf.addPage();

    pdf.setFillColor(teal).roundedRect(left, 32, 38, 38, 9, 9, "F");
    pdf.setDrawColor("#FFFFFF").setLineWidth(1.6).setLineJoin("round");
    pdf.lines([[0, -18], [12, -4], [0, 22]], left + 9, 62);
    pdf.lines([[8, 3], [0, 11]], left + 21, 48);
    pdf.line(left + 6, 62, left + 32, 62);
    for (const top of [48, 53, 58]) pdf.line(left + 13, top, left + 17, top);

    const headingX = left + 50;
    const headingWidth = width - 158;
    font(18, ink, true);
    let nameLines = wrap(property, headingWidth);
    if (nameLines.length > 1) {
      font(14, ink, true);
      nameLines = wrap(property, headingWidth);
    }
    y = 47;
    for (const line of nameLines) {
      text(line, headingX, y, headingWidth);
      y += pdf.getFontSize() + 3;
    }
    const subtitle = first
      ? tenant.hostel_address || tenant.hostel_location
      : `Applicant: ${tenant.full_name}`;
    font(9.5, muted);
    if (subtitle) {
      y -= 4;
      for (const line of wrap(subtitle.trim().replace(/\s+/g, " "), headingWidth)) {
        text(line, headingX, y, headingWidth);
        y += 13;
      }
    }
    font(8, muted, true).text("APPLICATION REF.", right, 45, { align: "right", charSpace: 0.5 });
    font(11, teal, true).text(reference, right, 63, { align: "right" });
    y = Math.max(85, y + 6);
    pdf.setDrawColor(rule).setLineWidth(0.7).line(left, y, right, y);
    pdf.setDrawColor(teal).setLineWidth(2.5).line(left, y, left + 38, y);
    y += 34;
    font(24, ink, true).text(title, left, y);
    if (first) {
      const status = displayLabel(tenant.status);
      const [color, background] = statusColors[tenant.status];
      font(10, color, true);
      const badgeWidth = pdf.getTextWidth(status) + 26;
      pdf.setFillColor(background).roundedRect(right - badgeWidth, y - 18, badgeWidth, 24, 12, 12, "F");
      pdf.text(status, right - badgeWidth / 2, y - 2, { align: "center" });
    } else if (continued) {
      font(10, muted).text("Continued", right, y - 2, { align: "right" });
    }
    y += 25;
  }

  function heading(number: number, title: string, x: number, top: number, span: number) {
    pdf.setFillColor(mint).roundedRect(x, top, 24, 19, 5, 5, "F");
    font(9, teal, true).text(String(number).padStart(2, "0"), x + 12, top + 13, { align: "center" });
    font(12.5, ink, true).text(title, x + 33, top + 14);
    pdf.setDrawColor(rule).setLineWidth(0.6).line(x + 45 + pdf.getTextWidth(title), top + 10, x + span, top + 10);
  }

  function section(number: number, title: string, minHeight: number) {
    if (y + minHeight > bottom) page(formTitle, true);
    heading(number, title, left, y, width);
    y += 32;
  }

  function row(fields: Field[], style: "plain" | "name" | "summary" = "plain", span = width) {
    const summary = style === "summary";
    const size = summary ? 13 : style === "name" ? 15 : 11;
    const step = fields.length === 2 ? 205 : width / fields.length;
    const cells = fields.map(([title, value], index) => {
      const offset = index * step;
      const space = index === fields.length - 1 ? span - offset : step;
      const maxWidth = space - (summary ? 28 : 16);
      const content = value?.trim().replace(/\s+/g, " ");
      font(size, ink, style !== "plain");
      return { title, offset, maxWidth, lines: wrap(content || "Not provided", maxWidth), missing: !content };
    });
    const lineCount = Math.max(...cells.map((cell) => cell.lines.length));
    const height = (summary ? 56 : size + 34) + (lineCount - 1) * (size + 4);
    if (y + height > bottom) page(formTitle, true);
    if (summary) pdf.setFillColor(mint).roundedRect(left, y, span, height, 8, 8, "F");
    for (const cell of cells) {
      const x = left + cell.offset + (summary ? 14 : 0);
      const top = y + (summary ? 12 : 0);
      if (summary && cell.offset) {
        pdf.setDrawColor("#BEDBD3").line(x - 14, y + 12, x - 14, y + height - 12);
      }
      label(cell.title, x, top + 8);
      font(cell.missing ? 10 : size, cell.missing ? muted : ink, !cell.missing && style !== "plain");
      cell.lines.forEach((line, i) => text(line, x, top + 15 + size + i * (size + 4), cell.maxWidth));
    }
    y += height;
  }

  function placePhoto(image: ApplicationImage | undefined, top: number) {
    const w = 35 * 72 / 25.4;
    const h = 45 * 72 / 25.4;
    const x = right - w;
    if (image) {
      // Only the portrait fills its frame. Never crop the supporting ID scans.
      const scale = Math.max(w / image.width, h / image.height);
      const iw = image.width * scale;
      const ih = image.height * scale;
      pdf.saveGraphicsState().rect(x, top, w, h, null).clip().discardPath();
      pdf.addImage(image.data, x + (w - iw) / 2, top + (h - ih) / 2, iw, ih);
      pdf.restoreGraphicsState();
    } else {
      pdf.setLineDashPattern([3, 2], 0);
      font(10, muted, true).text("Attach photo", x + w / 2, top + h / 2 - 3, { align: "center" });
      font(9, muted).text("35 x 45 mm", x + w / 2, top + h / 2 + 12, { align: "center" });
    }
    pdf.setDrawColor("#ABC5C3").setLineWidth(0.7).rect(x, top, w, h).setLineDashPattern([], 0);
    return width - w - 22;
  }

  const date = (value: string | null) => value ? formatDateInIndia(value) : null;
  page(formTitle);
  section(1, "Applicant details", 180);
  const besidePhoto = placePhoto(images.profile_photo, y);
  row([["Full name", tenant.full_name]], "name", besidePhoto);
  row([["Email address", tenant.email]], "plain", besidePhoto);
  row([["Phone", tenant.phone], ["Gender", displayLabel(tenant.gender)]], "plain", besidePhoto);
  row([["Occupation", displayLabel(tenant.occupation_type)], ["Institution / company", tenant.institution_name]]);

  y += 9;
  section(2, "Accommodation", 150);
  row([
    ["Room", tenant.room_number],
    ["Monthly rent", amount(tenant.agreed_rent_amount)],
    ["Security deposit", amount(tenant.security_deposit)],
  ], "summary");
  y += 16;
  row([
    ["Registered", date(tenant.created_at)],
    ["Join date", date(tenant.join_date)],
    ["Rent start date", date(tenant.rent_start_date)],
  ]);
  if (tenant.status === "moved_out" || tenant.move_out_date) {
    row([["Move-out date", date(tenant.move_out_date)], ["Deposit returned", amount(tenant.security_deposit_returned)]]);
  }

  const idType = tenant.govt_id_type || (tenant.aadhar_last4 ? "Aadhaar" : null);
  const last4 = tenant.govt_id_last4 || (idType === "Aadhaar" ? tenant.aadhar_last4 : null);
  const proof = last4 ? `${idType ?? "Government ID"} ending ${last4.slice(-4)}` : idType;
  const copies = attached.length === 1 ? "1 image attached" : `${attached.length} images attached`;
  y += 9;
  section(3, "Identity proof", 165);
  row([["Government ID", proof], ["ID copies", attached.length ? copies : "Not uploaded"]]);

  y = Math.max(y + 9, bottom - 128);
  section(4, "Signatures", 78);
  const signatureWidth = (width - 40) / 2;
  for (const [index, role] of ["Applicant signature", "Property representative"].entries()) {
    const x = left + index * (signatureWidth + 40);
    const line = bottom - 21;
    pdf.setDrawColor("#88A4A5").setLineWidth(0.8);
    pdf.line(x, line, x + signatureWidth - 92, line);
    pdf.line(x + signatureWidth - 78, line, x + signatureWidth, line);
    font(9, muted).text(role, x, line + 15);
    pdf.text("Date", x + signatureWidth - 78, line + 15);
  }

  if (terms?.trim()) {
    const paragraphs = terms.trim().replace(/\r\n?/g, "\n").split("\n");
    const firstLine = paragraphs[0].trim();
    const hasTitle = /^terms (?:and|&) conditions(?: for tenants)?$/i.test(firstLine);
    const title = hasTitle ? displayLabel(firstLine.toLowerCase()) : "Terms and conditions";
    page(title);
    const blocks = paragraphs.slice(hasTitle ? 1 : 0).map((paragraph) => {
      const heading = /^(?:\d+[.)] )?[A-Z][A-Z &/-]{2,70}$/.test(paragraph);
      const indent = /^[-*] /.test(paragraph) ? 10 : 0;
      font(10, ink, heading);
      const lines = paragraph.trim() ? wrap(paragraph, width - indent) : [];
      return { lines, heading, indent };
    });

    // Adjust leading, not type size, when a few lines would spill onto another sheet.
    const units = blocks.reduce((total, block) => total + (block.lines.length || 0.5), 0);
    const fit = (bottom - y - 1) / Math.max(1, units);
    const leading = fit < 13 ? 15 : Math.min(17, fit);
    for (const { lines, heading, indent } of blocks) {
      if (!lines.length) {
        y += leading / 2;
        continue;
      }
      const keep = heading ? 2 : Math.min(lines.length, 2);
      if (y + keep * leading > bottom) page(title, true);
      for (const [index, line] of lines.entries()) {
        if (y + leading > bottom) page(title, true);
        if (line === "---") {
          pdf.setDrawColor(rule).setLineWidth(0.7).line(left, y + 7, right, y + 7);
        } else {
          font(10, heading ? teal : ink, heading);
          text(line, left + (index ? indent : 0), y + 10, width - indent);
        }
        y += leading;
      }
    }
  }

  for (let index = 0; index < attached.length; index += 2) {
    page("Identity documents", index > 0);
    const pair = attached.slice(index, index + 2);
    const sideBySide = pair.length === 2 && pair.every(({ image }) => image.height > image.width);
    const span = sideBySide ? (width - 20) / 2 : width;
    const slotHeight = (bottom - y + 20) / (sideBySide ? 1 : pair.length);
    for (const [slot, { image, label }] of pair.entries()) {
      const x = left + (sideBySide ? slot * (span + 20) : 0);
      const top = y + (sideBySide ? 0 : slot * slotHeight);
      heading(index + slot + 1, label, x, top, span);
      const scale = Math.min((span - 16) / image.width, (slotHeight - 65) / image.height);
      const w = image.width * scale;
      const h = image.height * scale;
      pdf.setDrawColor(rule).roundedRect(x, top + 29, span, h + 16, 6, 6);
      pdf.addImage(image.data, x + (span - w) / 2, top + 37, w, h);
    }
  }

  const count = pdf.getNumberOfPages();
  const generated = formatDateInIndia(new Date());
  for (let index = 1; index <= count; index++) {
    pdf.setPage(index);
    pdf.setDrawColor(rule).setLineWidth(0.7).line(left, bottom + 16, right, bottom + 16);
    font(10, teal, true).text("NestDesk", left, bottom + 36);
    font(8.5, muted).text(`Confidential    /    Generated ${generated}`, left + 63, bottom + 36);
    pdf.text(`Page ${index} of ${count}`, right, bottom + 36, { align: "right" });
  }
  return pdf;
}

export async function loadTenantApplicationImages(tenant: TenantProfileDetail) {
  const images: ApplicationImages = {};
  await Promise.all(documents.map(async ({ type, label }) => {
    if (!tenant.document_presence[type]) return;
    const url = tenant[`${type}_url`];
    if (!url) throw new Error(`Could not access ${label.toLowerCase()}. Please try again.`);
    let objectUrl: string | undefined;
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error("Image download failed.");
      objectUrl = URL.createObjectURL(await response.blob());
      const image = new Image();
      image.src = objectUrl;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context || !canvas.width || !canvas.height) throw new Error("Image could not be decoded.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);
      images[type] = { data: canvas.toDataURL("image/jpeg", 0.92), width: canvas.width, height: canvas.height };
    } catch {
      throw new Error(`Could not load ${label.toLowerCase()}. Please try again.`);
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  }));
  return images;
}

export async function downloadTenantApplication(tenant: TenantProfileDetail, terms: string | null) {
  const images = await loadTenantApplicationImages(tenant);
  const pdf = createTenantApplicationPdf(tenant, terms, images);
  const name = [tenant.hostel_name, tenant.full_name].map((part) =>
    Array.from(part.replace(/[<>:"/\\|?*\x00-\x1f]/g, "").trim()).slice(0, 28).join("").replace(/\s+/g, "-"),
  ).filter(Boolean).join("-");
  await pdf.save(`${name || "tenant"}-application-form.pdf`, { returnPromise: true });
}
