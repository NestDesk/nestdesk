import { Funnel, Search } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { STATUS_OPTIONS, SORT_OPTION_LABELS } from "./tenant-constants";
import { TenantsFilterPopover } from "./TenantsFilterPopover";
import type { HostelSummary, TenantSortOption } from "./tenant-types";

type TenantsSearchToolbarProps = {
  searchQuery: string;
  statusFilter: string;
  hostelFilter: string;
  paymentStatusFilter: "all" | "paid" | "pending";
  sortOption: TenantSortOption;
  hostels: HostelSummary[];
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onHostelChange: (value: string) => void;
  onPaymentStatusChange: (value: "all" | "paid" | "pending") => void;
  onSortChange: (value: TenantSortOption) => void;
  onClear: () => void;
};

export function TenantsSearchToolbar({
  searchQuery,
  statusFilter,
  hostelFilter,
  paymentStatusFilter,
  sortOption,
  hostels,
  onSearchChange,
  onStatusChange,
  onHostelChange,
  onPaymentStatusChange,
  onSortChange,
  onClear,
}: TenantsSearchToolbarProps) {
  const hasActiveFilters =
    statusFilter !== "active" ||
    hostelFilter !== "all" ||
    paymentStatusFilter !== "all" ||
    sortOption !== "none";

  return (
    <div className="directory-controls">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search"
            aria-label="Search tenants"
            className="h-11 bg-card pl-9"
          />
        </div>
        <div className="shrink-0">
          <TenantsFilterPopover
            statusFilter={statusFilter}
            hostelFilter={hostelFilter}
            paymentStatusFilter={paymentStatusFilter}
            sortOption={sortOption}
            hostels={hostels}
            hasActiveFilters={hasActiveFilters}
            onStatusChange={onStatusChange}
            onHostelChange={onHostelChange}
            onPaymentStatusChange={onPaymentStatusChange}
            onSortChange={onSortChange}
            onClear={onClear}
          >
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Open tenant filters"
              title="Open tenant filters"
              className={
                hasActiveFilters
                  ? "h-11 w-11 shrink-0 border-primary/30 bg-accent text-primary"
                  : "h-11 w-11 shrink-0"
              }
            >
              <Funnel className="h-4 w-4" />
            </Button>
          </TenantsFilterPopover>
        </div>
      </div>
      <div className="directory-status" role="group" aria-label="Filter tenants by status">
        {[{ value: "all", label: "All" }, ...STATUS_OPTIONS].map(({ value, label }) => (
          <button
            type="button"
            key={value}
            aria-pressed={statusFilter === value}
            onClick={() => onStatusChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {(hostelFilter !== "all" || paymentStatusFilter !== "all" || sortOption !== "none") && (
        <p className="directory-scope text-xs text-muted-foreground">
          {[
            hostels.find((hostel) => hostel.id === hostelFilter)?.name,
            paymentStatusFilter === "paid"
              ? "Rent paid"
              : paymentStatusFilter === "pending"
                ? "Rent pending"
                : null,
            sortOption !== "none" ? "Sort by: " + SORT_OPTION_LABELS[sortOption] : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
    </div>
  );
}
