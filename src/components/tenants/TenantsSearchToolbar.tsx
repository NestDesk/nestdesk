import { ArrowUpDown, Building2 } from "lucide-react";
import { DirectorySelect, DirectoryToolbar } from "../ui/DirectoryToolbar";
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

export function TenantsSearchToolbar({
  searchQuery, changedSettings, statusFilter, hostelFilter, paymentStatusFilter, sortOption, hostels,
  onSearchChange, onStatusChange, onHostelChange, onPaymentStatusChange, onSortChange,
}: TenantsSearchToolbarProps) {
  return (
    <DirectoryToolbar
      id="tenant-search"
      label="Tenant directory"
      placeholder="Search tenants"
      hint="Search by name, phone, email, property or room."
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
      changedSettings={changedSettings}
    >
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
    </DirectoryToolbar>
  );
}
