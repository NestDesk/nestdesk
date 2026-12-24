import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, Eye, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { AdminInfo } from "./AdminInfo";
import { Heading, panel, SectionTitle, Unavailable } from "./AdminUI";
import { Button } from "../ui/button";
import { requireAdminPage } from "../../lib/admin/access";
import { casePageLink, caseTeams } from "../../lib/admin/cases";
import { maskedContact } from "../../lib/admin/customers";
import { createAdminClient } from "../../lib/supabase/admin";
import { formatDateInIndia } from "../../lib/date";

export const recordLink = "font-medium text-primary hover:underline";
export const recordGrid = "grid grid-cols-2 gap-3 lg:grid-cols-4";
export const recordRow =
  "flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm sm:px-5";

export async function customerAccess(params: Promise<{ id: string }>) {
  const { role, permissions } = await requireAdminPage("customers");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  return { id, admin: createAdminClient(), permissions, role };
}

export function money(amount: number | null | undefined) {
  return amount == null ? "—" : "₹" + Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export function contactLabel(row: { phone: string | null; email: string | null }) {
  const contact = maskedContact(row);
  return [contact.phone, contact.email].filter(Boolean).join(" · ") || "No contact on file";
}

export function RecordHeading({
  directory,
  name,
  description,
  help,
  children,
}: {
  directory: "Owners" | "Properties" | "Tenants";
  name: string;
  description: string;
  help: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2.5 break-words">
      <Link
        className={"inline-flex items-center gap-1.5 text-sm " + recordLink}
        href={"/admin/" + directory.toLowerCase()}
      >
        <ArrowLeft className="size-4" />
        {directory}
      </Link>
      <Heading title={name} description={description} help={help}>
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </Heading>
    </div>
  );
}

export function PreviewLink({
  owner,
  property,
  tenant,
}:
  { owner: string; property: string; tenant?: never } | { tenant: string; owner?: never; property?: never }) {
  const target = tenant ? "role=tenant&id=" + tenant : "role=owner&id=" + owner + "&property=" + property;
  return (
    <div className="flex items-center">
      <Button variant="outline" size="sm" asChild>
        <Link prefetch={false} href={"/admin/view-as?" + target}>
          <Eye />
          View as {tenant ? "tenant" : "owner"}
        </Link>
      </Button>
      <AdminInfo
        label="View as"
        text="Opens a time-limited, read-only support preview for this exact stay or property. Requires an eligible open case and additional verification. Access is logged."
      />
    </div>
  );
}

export function NewCase({ type, id }: { type: "owner" | "tenant"; id: string }) {
  return (
    <Button size="sm" asChild>
      <Link prefetch={false} href={"/admin/inbox?new=1&" + type + "=" + id}>
        <Plus />
        New case
      </Link>
    </Button>
  );
}

export async function LinkedCases({
  access,
  type,
}: {
  access: Awaited<ReturnType<typeof customerAccess>>;
  type: "owner" | "tenant";
}) {
  const { role, admin, id, permissions } = access;
  if (!permissions.includes("inbox")) return null;
  let query = admin
    .from("admin_cases")
    .select("id, title, status, team, updated_at")
    .in("team", caseTeams(role))
    .eq(type + "_id", id)
    .neq("status", "resolved");
  if (type === "owner") query = query.is("tenant_id", null);
  const { data, error } = await query.order("updated_at", { ascending: false }).limit(5);

  return (
    <section className={panel}>
      <SectionTitle
        title="Open support cases"
        help="Five most recently updated, unresolved cases linked directly to this record and visible to your team."
      >
        <Link href="/admin/inbox" className={recordLink + " text-sm"}>
          Inbox →
        </Link>
      </SectionTitle>
      {error ? (
        <Unavailable>Case history unavailable.</Unavailable>
      ) : data.length ? (
        data.map((row) => (
          <Link key={row.id} href={casePageLink(row.id)} className={recordRow + " hover:bg-muted/30"}>
            <span className={recordLink}>{row.title}</span>
            <span className="text-xs capitalize text-muted-foreground">
              {row.team} · {row.status.replace("_", " ")} · {formatDateInIndia(row.updated_at)}
            </span>
          </Link>
        ))
      ) : (
        <p className={recordRow}>No open cases in your teams.</p>
      )}
    </section>
  );
}

export function RecordFacts({
  title,
  help,
  facts,
}: {
  title: string;
  help: string;
  facts: [string, ReactNode, string?][];
}) {
  return (
    <section className={panel}>
      <SectionTitle title={title} help={help} />
      <dl>
        {facts.map(([label, value, tip]) => (
          <div key={label} className={recordRow}>
            <dt className="text-muted-foreground">
              {label}
              {tip && <AdminInfo label={label} text={tip} />}
            </dt>
            <dd className="min-w-0 break-all font-medium">{value ?? "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
