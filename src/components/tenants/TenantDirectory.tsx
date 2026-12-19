import Image from "next/image";
import { useMemo, type ReactNode } from "react";
import {
  BedDouble, ChevronRight, CircleCheck, Clock3, DoorOpen, History,
  Mail, Phone, Plus, ShieldCheck, SquarePen,
} from "lucide-react";
import { calculateDirectoryCoverage, groupTenantsByRoom, toISODate } from "../../lib/tenant-directory";
import { cn } from "../../lib/utils";
import { Expansion, ListCard } from "../ui/motion";
import { formatTenantAmount, formatTenantDate } from "./tenant-utils";
import type { RoomSummary, TenantPaymentCoverage, TenantRow, TenantSortOption, TenantStatus } from "./tenant-types";

type DirectoryProps = {
  tenants: TenantRow[];
  roomsByHostel: Record<string, RoomSummary[]>;
  profilePhotos: Record<string, string>;
  sortOption: TenantSortOption;
  editingId: string | null;
  onReview: (tenant: TenantRow) => void;
  onManage: (tenant: TenantRow) => void;
  onHistory: (tenant: TenantRow) => void;
  onPayment: (tenant: TenantRow) => void;
  onCoverage: (tenant: TenantRow, coverage: TenantPaymentCoverage) => void;
  renderEditor: (tenant: TenantRow) => ReactNode;
};

const statusColor: Record<TenantStatus, string> = {
  active: "bg-success/10 text-success",
  pending: "bg-warning/10 text-warning",
  moved_out: "bg-muted text-muted-foreground",
  rejected: "bg-destructive/10 text-destructive",
};

function RoomHeader({ id, tenant, room }: { id: string; tenant: TenantRow; room?: RoomSummary }) {
  const number = tenant.room_number?.trim();
  return (
    <div className="directory-room">
      <h2 id={id} className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <DoorOpen aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
          {number ? `Room ${number}` : "Unassigned"}
        </span>
        <span className="border-l border-input pl-2.5 text-[13px] font-medium text-muted-foreground">
          {tenant.hostel_name}
        </span>
      </h2>
      {number && room && (
        <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
          <BedDouble aria-hidden="true" className="size-3.5" />
          <span>{room.occupancy}/{room.capacity} <span className="directory-bed-label">beds occupied</span></span>
        </span>
      )}
    </div>
  );
}

type RowProps = Pick<DirectoryProps, "sortOption" | "onReview" | "onManage" | "onPayment" | "onHistory" | "onCoverage"> & {
  tenant: TenantRow;
  photoUrl?: string | null;
  coverage?: TenantPaymentCoverage;
  editing: boolean;
};

function TenantCard({
  tenant, editing, photoUrl, coverage, sortOption, onReview, onManage, onHistory, onPayment, onCoverage,
}: RowProps) {
  const { full_name: name, status, agreed_rent_amount: rent } = tenant;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  const active = status === "active";
  const showRoom = sortOption !== "room_number";
  const paid = coverage?.status === "paid";

  return (
    <article className="tenant-card" aria-labelledby={`tenant-name-${tenant.id}`}>
      <div className="tenant-identity">
        <button
          type="button"
          className="tenant-profile"
          onClick={() => onReview(tenant)}
          aria-label={`Review profile for ${name}`}
        >
          {photoUrl ? (
            <Image src={photoUrl} alt="" width={40} height={40} className="tenant-avatar object-cover" />
          ) : (
            <span className="tenant-avatar bg-accent text-accent-foreground" aria-hidden="true">{initials}</span>
          )}
          <span id={`tenant-name-${tenant.id}`} className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
          <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
        </button>
        <div className="tenant-state">
          {active ? (
            <span className="tenant-kyc inline-flex items-center gap-1" title="KYC done">
              <ShieldCheck aria-hidden="true" className="size-3.5" />
              <span>KYC<span className="sr-only"> done</span></span>
            </span>
          ) : !showRoom && <span>Profile {tenant.profile_completion_percentage}%</span>}
          <span className={cn("tenant-state-label", statusColor[status])}>
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
            {status.replace("_", " ")}
          </span>
        </div>
        <div className="tenant-contacts">
          {tenant.phone && (
            <a href={`tel:${tenant.phone}`}>
              <Phone aria-hidden="true" /><span className="truncate">{tenant.phone}</span>
            </a>
          )}
          {tenant.email && (
            <a href={`mailto:${tenant.email}`} title={tenant.email}>
              <Mail aria-hidden="true" /><span className="truncate">{tenant.email}</span>
            </a>
          )}
        </div>
        {showRoom && (
          <div className="tenant-assignment">
            <span className="font-medium text-foreground">
              {tenant.room_number ? `Room ${tenant.room_number}` : "Unassigned"}
            </span>
            <span>{tenant.hostel_name}</span>
            {sortOption === "join_date" && tenant.join_date ? (
              <span>Joined {formatTenantDate(tenant.join_date)}</span>
            ) : (!active || sortOption === "profile_completion") && (
              <span>Profile {tenant.profile_completion_percentage}%</span>
            )}
          </div>
        )}
      </div>
      <div className="tenant-billing">
        {rent != null ? (
          <span className="tenant-rate">
            <span className="sr-only">Rent </span>
            <strong>{formatTenantAmount(rent)}</strong> / month
          </span>
        ) : active ? <span>Rent not set</span> : null}
        {coverage ? (
          <button
            type="button"
            className={cn("tenant-balance", paid ? "text-success hover:bg-success/10" : "text-warning hover:bg-warning/10")}
            onClick={() => onCoverage(tenant, coverage)}
          >
            {paid ? <CircleCheck aria-hidden="true" /> : <Clock3 aria-hidden="true" />}
            {paid ? "Rent paid" : `${formatTenantAmount(coverage.pendingAmount)} pending`}
            <span className="sr-only"> — view rent details for {name}</span>
            <ChevronRight aria-hidden="true" className="size-3 shrink-0" />
          </button>
        ) : tenant.coverageUnavailable && active ? (
          <span>Status unavailable</span>
        ) : null}
      </div>
      <div className="tenant-actions" role="group" aria-label={`Actions for ${name}`}>
        <button type="button" onClick={() => onHistory(tenant)} aria-label={`Payment history for ${name}`}>
          <History aria-hidden="true" />History
        </button>
        <button type="button" onClick={() => onManage(tenant)} aria-label={`Manage ${name}`} aria-expanded={editing}>
          <SquarePen aria-hidden="true" />Manage
        </button>
        {status === "pending" && (
          <button type="button" className="tenant-action-main" onClick={() => onReview(tenant)} aria-label={`Review application for ${name}`}>
            Review <ChevronRight aria-hidden="true" />
          </button>
        )}
        {active && (
          <button type="button" className="tenant-action-payment" onClick={() => onPayment(tenant)} aria-label={`Add payment for ${name}`}>
            <Plus aria-hidden="true" />Add payment
          </button>
        )}
      </div>
    </article>
  );
}

export function TenantDirectory({
  tenants, roomsByHostel, profilePhotos, editingId, renderEditor, ...rowProps
}: DirectoryProps) {
  const grouped = rowProps.sortOption === "room_number";
  const groups = useMemo(() => grouped
    ? groupTenantsByRoom(tenants)
    : [{ key: "all", members: tenants }], [grouped, tenants]);
  const rooms = useMemo(() => new Map(
    Object.values(roomsByHostel).flat().map((room) => [room.id, room]),
  ), [roomsByHostel]);
  const coverage = useMemo(() => calculateDirectoryCoverage(
    tenants.filter((tenant) => !tenant.coverageUnavailable), toISODate(new Date()),
  ), [tenants]);

  return (
    <div className="directory-results">
      {groups.map(({ key, members }, index) => {
        const first = members[0];
        const headingId = grouped ? `room-heading-${first.id}` : undefined;
        return (
          <ListCard key={key} index={index} className="overflow-hidden rounded-xl">
            {headingId && <RoomHeader id={headingId} tenant={first} room={rooms.get(first.room_id ?? "")} />}
            <ul role="list" aria-labelledby={headingId} className="divide-y divide-border">
              {members.map((tenant) => {
                const editing = editingId === tenant.id;
                return (
                  <li key={tenant.id}>
                    <TenantCard
                      {...rowProps}
                      tenant={tenant}
                      editing={editing}
                      photoUrl={tenant.profile_photo_url ?? profilePhotos[tenant.id]}
                      coverage={coverage[tenant.id]}
                    />
                    <Expansion open={editing}>{editing && renderEditor(tenant)}</Expansion>
                  </li>
                );
              })}
            </ul>
          </ListCard>
        );
      })}
    </div>
  );
}
