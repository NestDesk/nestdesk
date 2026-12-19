import { propertyLabel, type BalanceSheet } from "./balanceSheet";

// One flat, filterable statement for CSV and Excel. Mark detail rows so they
// can be distinguished from their parent accounts and from subtotals.
export function balanceSheetRows({ range, selected, lines, notes }: BalanceSheet) {
  const period = { From: range.startDate, To: range.endDate };
  const scope = selected.map(propertyLabel).join(" / ");
  const amounts = (row: { opening: number; change: number; closing: number }) => ({
    "Opening (INR)": row.opening, "Change (INR)": row.change, "Closing (INR)": row.closing,
  });
  return [
    ...lines.map((line) => ({
      Section: line.section, Account: line.label, Type: line.kind, ...amounts(line),
      Property: scope, Detail: "", ...period,
    })),
    ...lines.flatMap((line) => line.details.map((item) => ({
      Section: line.section, Account: line.label, Type: "detail", ...amounts(item),
      Property: item.property, Detail: item.label, ...period,
    }))),
    ...notes.map((note) => ({
      Section: "Basis of preparation", Type: "note", Detail: note, ...period,
    })),
  ];
}
