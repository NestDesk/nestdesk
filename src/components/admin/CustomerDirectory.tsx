"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, RefreshCw, Search } from "lucide-react";
import { formatDateInIndia as date } from "../../lib/date";
import { PROPERTY_TYPE_LABELS } from "../../lib/property-types";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { AdminInfo } from "./AdminInfo";

type Contact = { id: string; phone?: string | null; email?: string | null };
type Owner = Contact & {
  full_name: string;
  plan: string;
  custom_plan_name: string | null;
  created_at: string;
  subscription_ends_at: string | null;
  onboarding_completed: boolean;
  hostel_count: number;
  active_tenant_count: number;
  unused_credit_paise?: number;
};
type Linked = Contact & { ownerId: string; owner: string; name: string; status: string; created: string };
type Tenant = Linked & {
  property: string;
  propertyId: string;
  room: string | null;
  linked: boolean;
  verified: boolean;
  joined: string | null;
};
type Property = Linked & {
  type: string;
  code: string | null;
  city: string;
  state: string;
  beds: number;
  occupied: number;
  blocked: number;
  rooms: number;
  conflicts: number;
  activeStays: number;
};
type Result = { owners?: Owner[]; tenants?: Tenant[]; properties?: Property[]; total: number };
type Kind = "owners" | "properties" | "tenants";
type Header = [string, string?];

const descriptions = {
  owners: {
    title: "Owners",
    prompt: "Name, email, mobile or owner ID",
    text: "Check setup, plan access and the properties each owner manages.",
    tip: "Setup complete means the owner finished onboarding. It does not mean they paid or are actively using NestDesk.",
    filters: { complete: "Setup complete", incomplete: "Incomplete" },
  },
  tenants: {
    title: "Tenants",
    prompt: "Name, email, mobile or tenant ID",
    text: "Find a stay and inspect portal access, rent coverage and receipts.",
    tip: "Each result represents one stay. Active residents count towards occupancy only when assigned to a usable room. Deleted records are excluded.",
    filters: { active: "Active", pending: "Pending", moved_out: "Moved out", rejected: "Rejected" },
  },
  properties: {
    title: "Properties",
    prompt: "Property, code, city, owner or contact",
    text: "Review room availability, active stays and assignment issues.",
    tip: "Usable bed capacity excludes inactive properties, inactive rooms and rooms under maintenance. Assignment issues flag stays without a usable bed.",
    filters: { active: "Active", inactive: "Inactive" },
  },
};
const limit = 25;

function directoryColumns(kind: Kind, credits: boolean): Header[] {
  if (kind === "owners")
    return [
      ["Owner"],
      ["Setup", descriptions.owners.tip],
      [
        "Access",
        "Current plan including valid grace periods. A credit-funded plan can provide access without a cash payment.",
      ],
      ["Properties", "Includes both active and inactive properties."],
      ["Stays", "Active, non-deleted tenant records across this owner’s properties."],
      ...(credits
        ? [["Credits", "Unused regular credit. Welcome promotions are tracked separately."] as Header]
        : []),
      ["Joined"],
    ];
  if (kind === "properties")
    return [
      ["Property"],
      ["Owner"],
      ["Status", "Active is the property setting. The property may still have no usable rooms."],
      ["Rooms", "All non-deleted rooms, including blocked inventory."],
      ["Beds used", descriptions.properties.tip],
      ["Stays", "All active stays, including those without an assigned room."],
      ["Created"],
    ];
  return [
    ["Tenant"],
    [
      "Stay",
      "A pending stay awaits owner approval. Moved-out and rejected stays are excluded from live occupancy.",
    ],
    ["Property"],
    ["Room"],
    ["Owner"],
    [
      "Portal",
      "Linked means a login is associated with this stay. Mobile verification and stay approval are separate.",
    ],
    ["Move-in", "If the move-in date is missing, the registration date is shown separately."],
  ];
}

function record(href: string, name: ReactNode) {
  return (
    <Link href={href} prefetch={false} className="font-medium text-primary hover:underline">
      {name}
      <ArrowUpRight className="ml-0.5 inline size-3.5" aria-hidden />
    </Link>
  );
}

function secondary(content: ReactNode) {
  return <div className="mt-0.5 text-xs text-muted-foreground">{content}</div>;
}

function contact(row: Contact) {
  return secondary([row.phone, row.email].filter(Boolean).join(" · ") || row.id.slice(0, 8));
}

function statusLabel(status: string) {
  const variant =
    status === "active" || status === "complete"
      ? "success"
      : status === "pending" || status === "incomplete"
        ? "warning"
        : "secondary";
  return (
    <Badge variant={variant} className="capitalize">
      {status.replace("_", " ")}
    </Badge>
  );
}

function directoryRows(data: Result | null, credits: boolean) {
  const rows: { id: string; cells: ReactNode[] }[] = [];
  for (const owner of data?.owners ?? []) {
    rows.push({
      id: owner.id,
      cells: [
        <>
          {record("/admin/owners/" + owner.id, owner.full_name)}
          {contact(owner)}
        </>,
        statusLabel(owner.onboarding_completed ? "complete" : "incomplete"),
        <>
          <span className="capitalize">{owner.custom_plan_name || owner.plan}</span>
          {owner.subscription_ends_at && secondary("Ends " + date(owner.subscription_ends_at))}
        </>,
        record("/admin/properties?owner=" + owner.id, owner.hostel_count),
        record("/admin/tenants?status=active&owner=" + owner.id, owner.active_tenant_count),
        ...(credits
          ? [
              owner.unused_credit_paise == null
                ? "—"
                : "₹" + (owner.unused_credit_paise / 100).toLocaleString("en-IN"),
            ]
          : []),
        date(owner.created_at),
      ],
    });
  }
  for (const tenant of data?.tenants ?? []) {
    rows.push({
      id: tenant.id,
      cells: [
        <>
          {record("/admin/tenants/" + tenant.id, tenant.name)}
          {contact(tenant)}
        </>,
        statusLabel(tenant.status),
        record("/admin/properties/" + tenant.propertyId, tenant.property || "Property"),
        tenant.room || "Unassigned",
        record("/admin/owners/" + tenant.ownerId, tenant.owner || "Owner"),
        <>
          {tenant.linked ? "Linked" : "Not linked"}
          {secondary(tenant.verified ? "Phone verified" : "Phone unverified")}
        </>,
        tenant.joined ? date(tenant.joined) : <>—{secondary("Registered " + date(tenant.created))}</>,
      ],
    });
  }
  for (const property of data?.properties ?? []) {
    rows.push({
      id: property.id,
      cells: [
        <>
          {record("/admin/properties/" + property.id, property.name)}
          {secondary(
            [property.code, property.city, PROPERTY_TYPE_LABELS[property.type] || property.type]
              .filter(Boolean)
              .join(" · "),
          )}
        </>,
        <>
          {record("/admin/owners/" + property.ownerId, property.owner || "Owner")}
          {contact(property)}
        </>,
        statusLabel(property.status),
        property.rooms,
        <>
          {property.beds ? property.occupied + " / " + property.beds : "None usable"}
          {property.blocked > 0 && secondary(property.blocked + " blocked")}
          {property.conflicts > 0 && (
            <p className="text-xs font-medium text-warning">{property.conflicts} without usable beds</p>
          )}
        </>,
        record("/admin/tenants?status=active&property=" + property.id, property.activeStays),
        date(property.created),
      ],
    });
  }
  return rows;
}

export function CustomerDirectory({ kind, credits = false }: { kind: Kind; credits?: boolean }) {
  const params = useSearchParams();
  const owner = kind === "owners" ? undefined : params.get("owner") || undefined;
  const property = kind === "tenants" ? params.get("property") || undefined : undefined;
  const key = kind === "owners" ? "setup" : "status";
  const filter = params.get(key) || "";
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "", 10) || 1);
  const [query, setQuery] = useState("");
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const meta = descriptions[kind];
  const headers = directoryColumns(kind, credits);
  const offset = (page - 1) * limit;
  const rows = directoryRows(data, credits);
  const loading = !error && !data;

  function href(status: string, currentPage = 1) {
    const next = new URLSearchParams();
    if (owner) next.set("owner", owner);
    if (property) next.set("property", property);
    if (status) next.set(key, status);
    if (currentPage > 1) next.set("page", String(currentPage));
    return "/admin/" + kind + (next.size ? "?" + next : "");
  }

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetch(kind === "owners" ? "/api/admin/owners" : "/api/admin/directory", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              kind,
              search: query,
              offset,
              limit,
              owner,
              property,
              [key]: filter || undefined,
            }),
          });
          const result = await response.json();
          if (controller.signal.aborted) return;
          if (response.ok) setData(result);
          else setError(result.error || "Could not load records.");
        } catch {
          if (!controller.signal.aborted) setError("Could not load records. Check the connection and retry.");
        }
      },
      query ? 300 : 0,
    );
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [kind, query, key, offset, owner, property, filter, version]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Customers</p>
          <div className="mt-1 flex items-center gap-1">
            <h1 className="text-2xl font-semibold tracking-tight">{meta.title}</h1>
            <AdminInfo label={meta.title} text={meta.tip} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{meta.text}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setVersion((v) => v + 1)}
          disabled={loading}
        >
          <RefreshCw className={loading ? "animate-spin" : ""} />
          {error ? "Retry" : "Refresh"}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative mr-auto w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" />
          <Input
            type="search"
            autoComplete="off"
            value={query}
            maxLength={254}
            placeholder={meta.prompt}
            aria-label={"Search " + kind}
            className="pl-9"
            onChange={(e) => {
              setQuery(e.target.value);
              if (page !== 1) window.history.replaceState(null, "", href(filter));
            }}
          />
        </div>
        <nav aria-label={"Filter " + kind} className="flex flex-wrap items-center gap-1">
          {Object.entries({ "": "All", ...meta.filters }).map(([value, text]) => (
            <Link
              key={value}
              href={href(value)}
              prefetch={false}
              scroll={false}
              className="rounded-lg px-3 py-2 text-[13px] font-medium text-muted-foreground hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
              aria-current={value === filter ? "page" : undefined}
            >
              {text}
            </Link>
          ))}
          <AdminInfo
            label="Directory filters"
            text="Search applies to the complete filtered directory, not just the current page. Use a full record ID for exact lookup. Contact details are masked in results."
          />
        </nav>
      </div>
      {(owner || property) && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {owner && record("/admin/owners/" + owner, "Owner · " + owner.slice(0, 8))}
          {property && record("/admin/properties/" + property, "Property · " + property.slice(0, 8))}
          <Link className="text-muted-foreground underline" href={"/admin/" + kind}>
            Clear scope
          </Link>
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border bg-card">
        <div className="overflow-x-auto" aria-busy={loading}>
          <table className="data-records w-full text-left text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                {headers.map(([label, info]) => (
                  <th
                    key={label}
                    scope="col"
                    className="whitespace-nowrap px-4 py-2.5 text-xs font-semibold text-muted-foreground"
                  >
                    {label}
                    {info && <AdminInfo label={label} text={info} />}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-muted/30">
                  {row.cells.map((cell, index) => (
                    <td
                      key={headers[index][0]}
                      data-label={headers[index][0]}
                      className="break-words px-4 py-3"
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <p role="status" className="p-8 text-center text-sm text-muted-foreground">
            {loading
              ? "Loading records…"
              : error || (page > 1 ? "This page is empty." : "No matching " + kind + ".")}
            {(error || page > 1) && (
              <Link
                href={"/admin/" + kind}
                onClick={() => setQuery("")}
                className="ml-2 text-primary underline"
              >
                Reset
              </Link>
            )}
          </p>
        )}
        {data && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground">
            <span aria-live="polite">
              {rows.length > 0 ? offset + 1 + "–" + (offset + rows.length) + " of " : ""}
              {data.total.toLocaleString("en-IN")} records
            </span>
            <div className="flex gap-2">
              {page > 1 && (
                <Button asChild size="sm" variant="outline">
                  <Link prefetch={false} href={href(filter, page - 1)}>
                    Previous
                  </Link>
                </Button>
              )}
              {offset + rows.length < data.total && (
                <Button asChild size="sm" variant="outline">
                  <Link prefetch={false} href={href(filter, page + 1)}>
                    Next
                  </Link>
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
