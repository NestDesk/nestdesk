"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpDown, Briefcase, ChevronRight, Copy, Phone, Users, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../../components/ui/button";
import { DirectorySelect, DirectoryToolbar } from "../../../../components/ui/DirectoryToolbar";
import { ListCard } from "../../../../components/ui/motion";
import { DirectorySummary, EmptyDirectory, TenantResource } from "../TenantResource";

type Contact = {
  id: string;
  name: string;
  phone: string;
  designation: string;
};

async function copyPhone(phone: string) {
  try {
    await navigator.clipboard.writeText(phone);
    toast.success("Phone number copied.");
  } catch {
    toast.error("Could not copy automatically. Select the number to copy it.");
  }
}

function SupportDirectory({ contacts }: { contacts: Contact[] }) {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [sort, setSort] = useState("default");
  const roles = Array.from(new Set(contacts.map((contact) => contact.designation).filter(Boolean))).sort();
  const term = search.trim().toLowerCase();
  const digits = term.replace(/\D/g, "");
  const changed = Number(!!role) + Number(sort !== "default");
  const matches = contacts.filter((contact) =>
    (!role || role === contact.designation) &&
    (!term || contact.name.toLowerCase().includes(term) || contact.designation?.toLowerCase().includes(term)
      || (digits && contact.phone?.replace(/\D/g, "").includes(digits))),
  );
  if (sort === "name") matches.sort((a, b) => a.name.localeCompare(b.name, "en-IN"));
  if (sort === "role") matches.sort((a, b) => (a.designation ?? "").localeCompare(b.designation ?? "", "en-IN"));

  function reset() {
    setSearch("");
    setRole("");
    setSort("default");
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <DirectorySummary noun="contact" visible={matches.length} total={contacts.length} reset={changed || search ? reset : undefined}>
        <Link className="overview-action" href="/tenant/maintenance"><Wrench /> Maintenance <ChevronRight /></Link>
      </DirectorySummary>
      {contacts.length > 0 && (
        <DirectoryToolbar id="staff-search" label="Support directory" placeholder="Search contacts"
          hint="Search by name, role or phone number." searchQuery={search} onSearchChange={setSearch} changedSettings={changed}>
          <DirectorySelect label="Role" icon={Briefcase} value={role} onChange={setRole}>
            <option value="">All roles</option>
            {roles.map((name) => <option key={name} value={name}>{name}</option>)}
          </DirectorySelect>
          <DirectorySelect label="Sort by" icon={ArrowUpDown} value={sort} onChange={setSort}>
            <option value="default">Default order</option>
            <option value="name">Name (A–Z)</option>
            <option value="role">Role (A–Z)</option>
          </DirectorySelect>
        </DirectoryToolbar>
      )}
      {!matches.length ? (
        <EmptyDirectory icon={Users} title={contacts.length ? "No matching contacts" : "No support contacts yet"}>
          {contacts.length ? "Try another search or reset the filters." : "Your property owner hasn’t added support staff yet."}
        </EmptyDirectory>
      ) : (
        <div className="property-list grid gap-3">
          {matches.map((contact, index) => (
            <ListCard key={contact.id} index={index} className="flex flex-col rounded-xl">
              <div className="flex flex-1 items-center gap-3 p-4">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                  {contact.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                </span>
                <div>
                  <h2 className="font-semibold tracking-tight">{contact.name}</h2>
                  <p className="text-[13px] text-muted-foreground">{contact.designation}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 border-t px-3 py-1.5">
                {contact.phone ? (
                  <>
                    <a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}
                      aria-label={`Call ${contact.name} at ${contact.phone}`}
                      className="flex min-h-11 flex-1 items-center gap-2 rounded-lg px-2 text-sm font-medium text-primary hover:bg-accent">
                      <Phone className="size-4 shrink-0" /> {contact.phone}
                    </a>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Copy ${contact.name}’s number`}
                      onClick={() => void copyPhone(contact.phone)}>
                      <Copy />
                    </Button>
                  </>
                ) : <p className="px-2 py-3 text-sm text-muted-foreground">No number on file</p>}
              </div>
            </ListCard>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TenantSupportStaffPage() {
  return (
    <TenantResource<Contact[]> resource="support-staff" label="support contacts">
      {(contacts) => <SupportDirectory contacts={contacts} />}
    </TenantResource>
  );
}
