"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpDown, BedDouble, DoorOpen, Layers3, PanelsTopLeft, Plus, RotateCcw } from "lucide-react";
import { PROPERTY_TYPE_LABELS } from "../../lib/property-types";
import { Button } from "../ui/button";
import { DirectorySelect, DirectoryToolbar } from "../ui/DirectoryToolbar";
import { ListCard } from "../ui/motion";
import { ActivatePropertyButton } from "./ActivatePropertyButton";
import { PropertyCardInvite } from "./PropertyCardInvite";
import { BuildingMark } from "./setup/BuildingMark";
import "./properties.css";

type Property = {
  id: string;
  name: string;
  property_type: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  is_active: boolean;
  tenant_join_token: string | null;
  property_code: string | null;
  floors: number;
  rooms: number;
  beds: number;
};

function addressOf(property: Property) {
  const parts = [property.address, property.city, property.state, property.pincode]
    .filter(Boolean).flatMap((line) => line.split(",")).map((part) => part.trim()).filter(Boolean);
  const keys = parts.map((part) => part.toLowerCase());
  return parts.filter((_, index) => keys.indexOf(keys[index]) === index).join(", ");
}

function PropertyCard({ property, verified, index }: { property: Property; verified: boolean; index: number }) {
  const ready = property.floors > 0 && property.rooms > 0;
  const active = property.is_active;
  const planLabel = ready ? "Floor plan" : property.floors ? "Add rooms" : "Set up property";
  return (
    <ListCard index={index} className="property-card rounded-xl">
      <div className="property-identity">
        <BuildingMark floors={property.floors} />
        <div className="min-w-0">
          <div className="property-title">
            <h2>{property.name}</h2>
            <span className="property-state" data-active={active}>
              {active ? "Active" : ready ? "Inactive" : "Setup needed"}
            </span>
          </div>
          <p>{property.property_type === "pg" ? "PG" : PROPERTY_TYPE_LABELS[property.property_type]} · {addressOf(property)}</p>
        </div>
      </div>
      {property.floors > 0 && (
        <dl className="property-counts">
          <div><dt><Layers3 aria-hidden="true" />Floors</dt><dd>{property.floors}</dd></div>
          <div><dt><DoorOpen aria-hidden="true" />Rooms</dt><dd>{property.rooms}</dd></div>
          <div><dt><BedDouble aria-hidden="true" />Beds</dt><dd>{property.beds}</dd></div>
        </dl>
      )}
      <div className="property-actions" role="group" aria-label={`Actions for ${property.name}`}>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/hostels/${property.id}/setup`} aria-label={`${planLabel} for ${property.name}`}>
            <PanelsTopLeft aria-hidden="true" />{planLabel}
          </Link>
        </Button>
        {active && property.tenant_join_token && (
          <PropertyCardInvite joinToken={property.tenant_join_token} propertyName={property.name} propertyCode={property.property_code ?? undefined} />
        )}
        {!active && ready && <ActivatePropertyButton hostelId={property.id} verified={verified} />}
      </div>
    </ListCard>
  );
}

export function PropertyDirectory({ properties, verified }: { properties: Property[]; verified: boolean }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");
  const term = query.trim().toLowerCase();
  const changed = Number(status !== "all") + Number(sort !== "newest");
  const visible = properties.filter((p) => {
    if (status === "active" && !p.is_active) return false;
    if (status === "inactive" && p.is_active) return false;
    return !term || [p.name, p.address, p.city, p.state, p.pincode, p.property_code].some((s) => s?.toLowerCase().includes(term));
  });
  if (sort === "name") visible.sort((a, b) => a.name.localeCompare(b.name, "en-IN", { numeric: true }));
  if (sort === "rooms") visible.sort((a, b) => b.rooms - a.rooms);
  const activeCount = properties.filter((p) => p.is_active).length;

  function reset() {
    setQuery("");
    setStatus("all");
    setSort("newest");
    document.getElementById("property-search")?.focus();
  }

  const addProperty = (
    <Button asChild variant={properties.length ? "outline" : "default"} size="sm">
      <Link href="/hostels/new"><Plus aria-hidden="true" />Add property</Link>
    </Button>
  );

  if (!properties.length) {
    return (
      <section className="property-empty">
        <BuildingMark floors={3} />
        <h2>No properties yet</h2>
        <p>Start with the address, then set up floors and rooms.</p>
        {addProperty}
      </section>
    );
  }

  return (
    <div className="property-directory">
      <header className="property-directory-header">
        <div role="status">
          {term || changed ? (
            <>
              <span>{visible.length} of {properties.length}</span>
              <button type="button" onClick={reset} aria-label="Reset property filters and search">
                <RotateCcw aria-hidden="true" /> Reset
              </button>
            </>
          ) : (
            <>
              <strong>{properties.length} {properties.length === 1 ? "property" : "properties"}</strong>
              {properties.length > 1 && <span>{activeCount} active</span>}
            </>
          )}
        </div>
        {addProperty}
      </header>
      {properties.length > 1 && (
        <DirectoryToolbar id="property-search" label="Property directory" placeholder="Search properties"
          hint="Search by name, address or property code." searchQuery={query} onSearchChange={setQuery} changedSettings={changed}>
          <DirectorySelect label="Status" value={status} onChange={setStatus}>
            <option value="all">All properties</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </DirectorySelect>
          <DirectorySelect label="Sort by" icon={ArrowUpDown} value={sort} onChange={setSort}>
            <option value="newest">Newest first</option>
            <option value="name">Name (A–Z)</option>
            <option value="rooms">Most rooms</option>
          </DirectorySelect>
        </DirectoryToolbar>
      )}
      <div className="property-grid">
        {visible.map((property, index) => <PropertyCard key={property.id} property={property} verified={verified} index={index} />)}
      </div>
      {!visible.length && <p className="property-empty">No matching properties.</p>}
    </div>
  );
}
