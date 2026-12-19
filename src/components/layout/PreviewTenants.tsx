"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { DEFAULT_TENANT_SORT, filterDirectoryTenants } from "../../lib/tenant-directory";
import { TenantDirectory } from "../tenants/TenantDirectory";
import { TenantsSummary } from "../tenants/TenantsSummary";
import { TenantsTabs } from "../tenants/TenantsTabs";
import type { RoomSummary, TenantRow, TenantSummary } from "../tenants/tenant-types";
import { Input } from "../ui/input";
import "../../app/(dashboard)/tenants/tenants.css";

type PreviewTenantsProps = {
  tenants: TenantRow[];
  roomsByHostel: Record<string, RoomSummary[]>;
};

export function PreviewTenants({ tenants, roomsByHostel }: PreviewTenantsProps) {
  const [tab, setTab] = useState<"tenants" | "summary">("tenants");
  const [query, setQuery] = useState("");
  const matches = filterDirectoryTenants(tenants, query, DEFAULT_TENANT_SORT);
  const empty = { total: 0, active: 0, pending: 0, moved_out: 0, rejected: 0 };
  const summary = { ...empty, total: tenants.length };
  const properties: Record<string, TenantSummary & { name: string }> = {};
  for (const { hostel_id, hostel_name, status } of tenants) {
    const property = properties[hostel_id] ??= { name: hostel_name, ...empty };
    property.total++;
    property[status]++;
    summary[status]++;
  }

  return (
    <div className="min-w-0 space-y-4">
      <TenantsTabs activeTab={tab} onTabChange={setTab} total={matches.length} />
      {tab === "summary" ? (
        <TenantsSummary
          summary={summary}
          hostelsCount={Object.keys(roomsByHostel).length}
          propertyStatusCounts={properties}
        />
      ) : (
        <div id="tenants-panel" role="tabpanel" aria-labelledby="tenants-tab" className="space-y-3">
          <label className="relative block">
            <Search aria-hidden="true" className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Search demo tenants by name, property or room"
              placeholder="Search tenants"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-9 pl-8 text-[13px] shadow-none"
            />
          </label>
          {matches.length ? (
            <TenantDirectory
              readOnly
              tenants={matches}
              roomsByHostel={roomsByHostel}
              sortOption={DEFAULT_TENANT_SORT}
            />
          ) : (
            <p role="status" className="rounded-xl border border-dashed py-8 text-center text-sm">
              No tenants found
            </p>
          )}
        </div>
      )}
    </div>
  );
}
