"use client";

import { Fragment, useRef, useState } from "react";
import {
  ChartNoAxesCombined, ChevronRight, ChevronsDownUp, ChevronsUpDown, Download, FileSpreadsheet,
  FileText, Info, LoaderCircle, ReceiptText, Table2, Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { formatDateInIndia, toIndianDateString } from "../../lib/date";
import type { BalanceLine, BalanceSheet } from "../../lib/reports/balanceSheet";
import { balanceSheetRows } from "../../lib/reports/balanceSheetRows";
import { exportToCSV, exportToExcel } from "../../lib/reports/exportUtils";
import { shiftDate } from "../../lib/reports/period";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { ListPagination } from "../ui/list-pagination";
import { quantity } from "./ReportParts";

export function BalanceSheetExport({ sheet }: { sheet: BalanceSheet }) {
  const [busy, setBusy] = useState(false);
  async function download(format: "csv" | "xlsx" | "pdf") {
    setBusy(true);
    try {
      const filename = `balance-sheet-${sheet.range.startDate}_${sheet.range.endDate}.${format}`;
      if (format === "pdf") {
        const { exportBalanceSheetPdf } = await import("../../lib/reports/balanceSheetPdf");
        await exportBalanceSheetPdf(sheet, filename);
      } else {
        const save = format === "csv" ? exportToCSV : exportToExcel;
        await save(balanceSheetRows(sheet), filename);
      }
    } catch {
      toast.error("Could not download the balance sheet. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" disabled={busy} aria-label="Download balance sheet" aria-busy={busy}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Download />}<span>Download</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem onSelect={() => download("csv")}><Table2 className="size-4" />CSV</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => download("xlsx")}><FileSpreadsheet className="size-4" />Excel (.xlsx)</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => download("pdf")}><FileText className="size-4" />PDF</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const groups = [
  { section: "Assets", icon: Wallet, tone: "teal" },
  { section: "Liabilities", icon: ReceiptText, tone: "orange" },
  { section: "Equity", icon: ChartNoAxesCombined, tone: "blue" },
] as const;
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format;

function Amounts({ row }: { row: Pick<BalanceLine, "opening" | "change" | "closing"> }) {
  return <>
    <td data-heading="Opening">{money(row.opening)}</td>
    <td data-heading="Change">{row.change > 0 && "+"}{money(row.change)}</td>
    <td data-heading="Closing">{money(row.closing)}</td>
  </>;
}

function AccountDetails({ line, multiple }: { line: BalanceLine; multiple: boolean }) {
  const [page, setPage] = useState(1);
  const first = useRef<HTMLTableRowElement>(null);
  const pageSize = 12;
  const start = (page - 1) * pageSize;
  return <>
    {line.details.slice(start, start + pageSize).map((row, index) => (
      <tr key={start + index} data-kind="detail" ref={index === 0 ? first : undefined}>
        <th scope="row">{row.label}{multiple && <small>{row.property}</small>}</th>
        <Amounts row={row} />
      </tr>
    ))}
    {line.details.length > pageSize && (
      <tr className="balance-pagination">
        <td colSpan={4}>
          <ListPagination label={`${line.label} details`} page={page} total={line.details.length} pageSize={pageSize}
            onPageChange={(next) => {
              setPage(next);
              first.current?.previousElementSibling?.scrollIntoView({ block: "start" });
            }} />
        </td>
      </tr>
    )}
  </>;
}

export function BalanceSheetView({ sheet }: { sheet: BalanceSheet }) {
  const { range, lines, selected, notes } = sheet;
  const [expanded, setExpanded] = useState<string[]>([]);
  const accounts = lines.filter((line) => line.details.length).map((line) => line.label);
  const allOpen = expanded.length === accounts.length;
  return (
    <section className="report-panel balance-sheet">
      <div className="balance-bar">
        <p>{quantity(selected.length, "property")} · INR{range.endDate > toIndianDateString() && " · Includes projections"}</p>
        {accounts.length > 0 && <button type="button" className="report-link" onClick={() => setExpanded(allOpen ? [] : accounts)}>
          {allOpen ? <ChevronsDownUp /> : <ChevronsUpDown />}{allOpen ? "Collapse all" : "Expand all"}
        </button>}
      </div>
      {!accounts.length && <p className="balance-empty">No balances or activity recorded through {formatDateInIndia(range.endDate)}.</p>}
      <table aria-label="Balance sheet in Indian rupees">
        <thead>
          <tr>
            <th scope="col">Account</th>
            <th scope="col">Opening<small>{formatDateInIndia(shiftDate(range.startDate, -1))}</small></th>
            <th scope="col">Change<small>During period</small></th>
            <th scope="col">Closing<small>{formatDateInIndia(range.endDate)}</small></th>
          </tr>
        </thead>
        {groups.map(({ section, icon: Icon, tone }) => (
          <tbody key={section}>
            <tr className="balance-group">
              <th scope="rowgroup" colSpan={4}>
                <span className="report-symbol" data-color={tone}><Icon aria-hidden="true" /></span>{section}
              </th>
            </tr>
            {lines.filter((line) => line.section === section).map((line) => {
              const open = expanded.includes(line.label);
              return <Fragment key={line.label}>
                <tr data-kind={line.kind}>
                  <th scope="row">
                    {line.details.length ? (
                      <button type="button" aria-expanded={open}
                        onClick={() => setExpanded(open ? expanded.filter((key) => key !== line.label) : [...expanded, line.label])}>
                        <ChevronRight aria-hidden="true" />{line.label}
                      </button>
                    ) : line.label}
                  </th>
                  <Amounts row={line} />
                </tr>
                {open && <AccountDetails line={line} multiple={selected.length > 1} />}
              </Fragment>;
            })}
          </tbody>
        ))}
      </table>
      <details className="balance-notes">
        <summary><Info aria-hidden="true" />How these balances are calculated<ChevronRight aria-hidden="true" /></summary>
        <ul>{notes.map((note) => <li key={note}>{note}</li>)}</ul>
      </details>
    </section>
  );
}
