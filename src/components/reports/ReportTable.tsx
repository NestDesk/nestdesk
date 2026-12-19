"use client";

import { useMemo, type ReactNode } from "react";
import {
  flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Download } from "lucide-react";
import { exportToCSV } from "../../lib/reports/exportUtils";
import { Button } from "../ui/button";
import { ListPagination } from "../ui/list-pagination";
import { PanelTitle } from "./ReportParts";

export type Column<Row> = {
  key: keyof Row & string;
  title: string;
  numeric?: boolean;
  wrap?: boolean;
  render?: (row: Row) => ReactNode;
  exportValue?: (row: Row) => string | number | null;
};

export function ReportTable<Row extends { id: string }>({
  title, description, columns, rows, empty, sortBy, fileName, controls,
}: {
  title: string;
  description: ReactNode;
  columns: Column<Row>[];
  rows: Row[];
  empty: string;
  sortBy?: string;
  fileName?: string;
  controls?: ReactNode;
}) {
  const definitions = useMemo<ColumnDef<Row>[]>(() => columns.map((column) => ({
    id: column.key,
    header: column.title,
    accessorFn: (row) => row[column.key],
    sortingFn: column.numeric ? "basic" : "alphanumeric",
    cell: ({ row }) => column.render ? column.render(row.original) : String(row.original[column.key] ?? "—"),
  })), [columns]);
  const pageSize = 12;
  const table = useReactTable({
    data: rows, columns: definitions, getRowId: (row) => row.id,
    initialState: { pagination: { pageSize, pageIndex: 0 }, sorting: sortBy ? [{ id: sortBy, desc: true }] : [] },
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(),
  });
  function download() {
    const values = table.getSortedRowModel().rows.map(({ original }) => Object.fromEntries(columns.map((column) => [
      column.title, column.exportValue ? column.exportValue(original) : original[column.key],
    ])));
    void exportToCSV(values, fileName);
  }
  return (
    <section className="report-panel report-table">
      <PanelTitle title={title} description={description} actions={fileName && (
        <Button variant="outline" size="sm" disabled={!rows.length} onClick={download}>
          <Download />Export CSV
        </Button>
      )} />
      {controls}
      <div className="overflow-x-auto">
        <table className="data-records sortable-records w-full text-left" aria-label={title}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map(({ id, column, index }) => {
                  const order = column.getIsSorted();
                  const Icon = order === "asc" ? ArrowUp : order === "desc" ? ArrowDown : ArrowUpDown;
                  return (
                    <th scope="col" key={id} data-numeric={columns[index].numeric}
                      aria-sort={order === "asc" ? "ascending" : order === "desc" ? "descending" : undefined}>
                      <button className="inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground"
                        type="button" onClick={column.getToggleSortingHandler()}>
                        {columns[index].title}<Icon className="size-3.5 opacity-70" aria-hidden="true" />
                      </button>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell, index) => (
                  <td key={cell.id} data-label={columns[index].title} data-numeric={columns[index].numeric} data-wrap={columns[index].wrap}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="p-8 text-center text-sm text-muted-foreground">{empty}</p>}
      {rows.length > pageSize && <div className="border-t px-4">
        <ListPagination label={`${title} pages`} page={table.getState().pagination.pageIndex + 1} total={rows.length}
          pageSize={pageSize} onPageChange={(page) => table.setPageIndex(page - 1)} />
      </div>}
    </section>
  );
}
