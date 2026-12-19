import type { Cell, Row } from "write-excel-file/universal-single-thread";

function csvField(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  const text = String(value ?? "");
  const safe = /^[\t\r\n]|^\s*[=+@-]/.test(text) ? "'" + text : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function csvText(rows: Record<string, unknown>[]) {
  const headers = Object.keys(rows[0] ?? {});
  return [headers.map(csvField).join(","), ...rows.map((row) => headers.map((key) => csvField(row[key])).join(","))]
    .join("\r\n");
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function exportToCSV(
  rows: Record<string, unknown>[],
  filename = "report.csv",
) {
  if (!rows.length) return;
  download(new Blob(["\uFEFF", csvText(rows)], { type: "text/csv;charset=utf-8;" }), filename);
}

function excelCell(value: unknown, header: string): Cell {
  if (value == null) return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    return header.includes("INR") ? { value, format: "#,##0.00" } : value;
  }
  if (typeof value === "boolean") return value;
  // Keep user-entered text literal, including leading "=" and numeric-looking identifiers.
  return { type: String, value: String(value), wrap: true };
}

export async function excelBlob(rows: Record<string, unknown>[]) {
  // The browser writer uses blob workers, which the dashboard's CSP disallows.
  const { default: writeExcelFile } = await import("write-excel-file/universal-single-thread");
  const headers = Object.keys(rows[0] ?? {});
  const columns = headers.map((key) => ({ width: Math.max(15, key.length + 4) }));
  const data: Row[] = [headers.map((value) => ({
    value, fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#115E59", height: 22,
  }))];
  for (const row of rows) {
    data.push(headers.map((key, index) => {
      const value = row[key];
      const width = Math.min(55, String(value ?? "").length + 4);
      columns[index].width = Math.max(columns[index].width, width);
      return excelCell(value, key);
    }));
  }
  return writeExcelFile(data, { sheet: "Report", columns, stickyRowsCount: 1 }).toBlob();
}

export async function exportToExcel(
  rows: Record<string, unknown>[],
  filename = "report.xlsx",
) {
  if (!rows.length) return;
  download(await excelBlob(rows), filename);
}
