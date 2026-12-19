import { formatDateInIndia } from "../date";
import { propertyLabel, type BalanceSheet } from "./balanceSheet";
import { shiftDate } from "./period";

type Line = BalanceSheet["lines"][number];
type Row = Line | Line["details"][number];

const ink = "#183332";
const teal = "#087565";
const muted = "#526969";
const amount = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function exportBalanceSheetPdf(sheet: BalanceSheet, filename: string) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ format: "a4", unit: "pt", compress: true });
  const margin = 36;
  const right = pdf.internal.pageSize.getWidth() - margin;
  const bottom = pdf.internal.pageSize.getHeight() - 54;
  const width = right - margin;
  const column = 101;
  const labelWidth = width - 3 * column - 16;
  const from = formatDateInIndia(sheet.range.startDate);
  const through = formatDateInIndia(sheet.range.endDate);
  const opening = formatDateInIndia(shiftDate(sheet.range.startDate, -1));
  pdf.setProperties({ title: `Balance sheet as of ${through}`, author: "NestDesk" });
  let y = 0;

  function font(size: number, color: string, bold = false) {
    return pdf.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(color);
  }

  // Standard PDF fonts can't shape Indian scripts. Use browser fonts for just
  // those names, keeping the rest of the document selectable and searchable.
  function text(value: string, x: number, baseline: number, maxWidth: number) {
    if (!/[^\x20-\xff‘’“”–—]/.test(value)) {
      pdf.text(value, x, baseline);
      return;
    }
    const canvas = document.createElement("canvas");
    const size = pdf.getFontSize();
    canvas.width = Math.ceil(maxWidth * 3);
    canvas.height = Math.ceil(size * 4.8);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not render text for the PDF.");
    context.scale(3, 3);
    context.font = `${size}px sans-serif`;
    context.fillStyle = pdf.getTextColor();
    context.fillText(value, 0, size * 1.15, maxWidth);
    pdf.addImage(canvas, "PNG", x, baseline - size * 1.15, canvas.width / 3, canvas.height / 3);
  }

  function page() {
    if (y) pdf.addPage();
    pdf.setFillColor(teal).rect(margin, 28, 20, 3, "F");
    font(11, teal, true).text("NestDesk", margin, 48);
    font(9, muted).text(`${from} to ${through}    /    INR`, right, 48, { align: "right" });
    font(21, ink, true).text("Balance sheet", margin, 77);
    font(9, muted).text(`Opening: ${opening}     Closing: ${through}`, right, 77, { align: "right" });
    y = 94;
  }

  function paragraph(value: string) {
    const lines: string[] = font(9, muted).splitTextToSize(value, width);
    for (const line of lines) {
      if (y + 13 > bottom) page();
      text(line, margin, y + 9, width);
      y += 13;
    }
    y += 4;
  }

  function numbers(cells: string[]) {
    const size = pdf.getFontSize();
    cells.forEach((cell, index) => {
      pdf.setFontSize(size);
      const scale = Math.min(1, (column - 10) / pdf.getTextWidth(cell));
      pdf.setFontSize(scale * size).text(cell, right - 8 - (2 - index) * column, y + 14, { align: "right" });
    });
  }

  function table(title: string, rows: Row[]) {
    let header = true;
    y += 8;
    for (const row of rows) {
      const total = "kind" in row && row.kind !== "account";
      const grand = "kind" in row && row.kind === "grand";
      const labels: string[] = font(9, ink, total).splitTextToSize(row.label, labelWidth);
      const property: string[] = "property" in row ? font(8, muted).splitTextToSize(row.property, labelWidth) : [];
      const height = 10 + 12 * (labels.length + property.length);
      if (y + height + (header ? 22 : 0) > bottom) {
        page();
        header = true;
      }
      if (header) {
        pdf.setFillColor("#e4f3ef").rect(margin, y, width, 22, "F");
        font(9, teal, true).text(title, margin + 8, y + 14);
        numbers(["Opening", "Change", "Closing"]);
        y += 22;
        header = false;
      }
      if (total) pdf.setFillColor(grand ? teal : "#f1f6f5").rect(margin, y, width, height, "F");
      font(9, grand ? "#ffffff" : ink, total);
      labels.forEach((label, i) => text(label, margin + 8, y + 14 + i * 12, labelWidth));
      numbers([row.opening, row.change, row.closing].map((value) => amount.format(value)));
      font(8, muted);
      property.forEach((line, i) => text(line, margin + 8, y + 14 + (labels.length + i) * 12, labelWidth));
      y += height;
      pdf.setDrawColor("#e1e9e8").setLineWidth(0.5).line(margin, y, right, y);
    }
  }

  page();
  paragraph(sheet.selected.map(propertyLabel).join("  /  "));
  for (const section of new Set(sheet.lines.map((row) => row.section))) {
    table(section, sheet.lines.filter((row) => row.section === section));
  }
  if (y + 66 > bottom) page();
  font(11, ink, true).text("How to read this statement", margin, y + 24);
  y += 34;
  sheet.notes.forEach(paragraph);

  const accounts = sheet.lines.filter((row) => row.details.length);
  if (accounts.length) {
    page();
    font(12, ink, true).text("Account breakdowns", margin, y + 10);
    y += 16;
    for (const row of accounts) table(row.label, row.details);
  }
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setDrawColor("#cedddb").line(margin, bottom + 10, right, bottom + 10);
    font(8, muted).text("NestDesk    /    Operating balances in INR", margin, bottom + 26);
    pdf.text(`${i} / ${pages}`, right, bottom + 26, { align: "right" });
  }
  await pdf.save(filename, { returnPromise: true });
}
