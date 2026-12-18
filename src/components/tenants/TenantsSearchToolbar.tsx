import { useRef, type ReactNode } from "react";
import { ArrowUpDown, Building2, ChevronDown, Search, SlidersHorizontal, X, type LucideIcon } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../ui/accordion";
import { Input } from "../ui/input";
import { STATUS_OPTIONS, SORT_OPTION_LABELS } from "./tenant-constants";
import type { HostelSummary, TenantSortOption } from "./tenant-types";

type RentFilter = "all" | "paid" | "pending";

type TenantsSearchToolbarProps = {
  searchQuery: string;
  changedSettings: number;
  statusFilter: string;
  hostelFilter: string;
  paymentStatusFilter: RentFilter;
  sortOption: TenantSortOption;
  hostels: HostelSummary[];
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onHostelChange: (value: string) => void;
  onPaymentStatusChange: (value: RentFilter) => void;
  onSortChange: (value: TenantSortOption) => void;
};

function DirectorySelect<T extends string>({ label, value, onChange, icon: Icon, children }: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <label className="directory-select min-w-0">
      <span>{label}</span>
      <span className="relative mt-1 block">
        {Icon && <Icon className="directory-field-icon" aria-hidden="true" />}
        <select value={value} onChange={(event) => onChange(event.target.value as T)}>
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2" aria-hidden="true" />
      </span>
    </label>
  );
}

export function TenantsSearchToolbar({
  searchQuery, changedSettings, statusFilter, hostelFilter, paymentStatusFilter, sortOption, hostels,
  onSearchChange, onStatusChange, onHostelChange, onPaymentStatusChange, onSortChange,
}: TenantsSearchToolbarProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  return (
    <Accordion type="single" collapsible role="search" aria-label="Tenant directory">
      <AccordionItem value="filters" className="directory-toolbar grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1.5 border-0">
        <div className="relative text-muted-foreground">
          <label htmlFor="tenant-search" className="sr-only">Search tenants</label>
          <span id="tenant-search-hint" className="sr-only">Search by name, phone, email, property or room.</span>
          <Search className="directory-field-icon" aria-hidden="true" />
          <Input
            ref={searchRef}
            id="tenant-search"
            type="search"
            value={searchQuery}
            maxLength={200}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search tenants"
            aria-describedby="tenant-search-hint"
            className="h-9 py-1 pl-8 pr-9 font-normal text-foreground shadow-none placeholder-shown:pr-2 [&::-webkit-search-cancel-button]:hidden"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md hover:bg-muted hover:text-foreground"
              onClick={() => {
                onSearchChange("");
                searchRef.current?.focus();
              }}
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <AccordionTrigger className="min-h-9 gap-1 rounded-lg border border-input bg-card px-2.5 py-0 text-xs hover:border-primary/50 data-[state=open]:border-primary/40 data-[state=open]:bg-accent data-[state=open]:text-primary [&>svg]:size-3.5">
          <span className="inline-flex items-center gap-1">
            <SlidersHorizontal className="size-3" aria-hidden="true" />
            Filters &amp; sort
          </span>
          {changedSettings > 0 && (
            <span className="grid size-4 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">
              {changedSettings}
              <span className="sr-only">{changedSettings === 1 ? " setting changed" : " settings changed"}</span>
            </span>
          )}
        </AccordionTrigger>
        <div className="col-span-full -mx-1">
          <AccordionContent className="directory-controls px-1 pb-1 pt-1.5">
            <DirectorySelect label="Property" icon={Building2} value={hostelFilter} onChange={onHostelChange}>
              <option value="all">All properties</option>
              {hostels.map((hostel) => (
                <option key={hostel.id} value={hostel.id}>{hostel.name}</option>
              ))}
            </DirectorySelect>
            <DirectorySelect label="Tenant status" value={statusFilter} onChange={onStatusChange}>
              <option value="all">All statuses</option>
              {STATUS_OPTIONS.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </DirectorySelect>
            <DirectorySelect label="Rent status" value={paymentStatusFilter} onChange={onPaymentStatusChange}>
              <option value="all">All statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
            </DirectorySelect>
            <DirectorySelect label="Sort by" icon={ArrowUpDown} value={sortOption} onChange={onSortChange}>
              {Object.entries(SORT_OPTION_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </DirectorySelect>
          </AccordionContent>
        </div>
      </AccordionItem>
    </Accordion>
  );
}
