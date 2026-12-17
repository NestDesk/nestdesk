import { Button } from "./button";

export function ListPagination({
  page, total, pageSize, onPageChange, label, disabled = false,
}: {
  page: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  label: string;
  disabled?: boolean;
}) {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  if (lastPage <= 1) return null;

  return (
    <nav aria-label={label} className="flex items-center justify-between gap-2 py-2">
      <Button type="button" variant="outline" size="sm" disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}>
        Previous
      </Button>
      <span className="text-sm text-muted-foreground" aria-live="polite">
        Page {page} of {lastPage}
      </span>
      <Button type="button" variant="outline" size="sm" disabled={disabled || page >= lastPage} onClick={() => onPageChange(page + 1)}>
        Next
      </Button>
    </nav>
  );
}
