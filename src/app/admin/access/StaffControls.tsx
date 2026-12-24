"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { AdminVerification } from "../../../components/admin/AdminVerification";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { ADMIN_ROLES, type AdminRole } from "../../../lib/admin/permissions";
import { formatDateTimeInIndia } from "../../../lib/date";

type Staff = { user_id: string; email: string; role: AdminRole; changed_at: string };
type Session = { id: string; staff_id: string; target_role: string; case_id: string; expires_at: string };
const descriptions: Record<AdminRole, string> = {
  administrator: "All modules, role management, support previews and audit.",
  support: "Customer records, portfolio operations, support inbox and case-scoped previews.",
  finance: "Subscription billing, plans, credits and finance cases. No tenant access.",
  sales: "Lead pipeline and growth reporting. No tenant or financial actions.",
  auditor: "Audit history and overview. No customer or billing changes.",
};

async function change(body: object) {
  const response = await fetch("/api/admin/access", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error ?? "Could not update access.");
  }
}

export function StaffControls({
  staff,
  sessions,
  actorId,
}: {
  staff: Staff[];
  sessions: Session[];
  actorId: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole | null>("support");
  const [targetId, setTargetId] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [pending, setPending] = useState(false);

  async function revokePreview(id: string) {
    setPending(true);
    try {
      await change({ action: "revokeSession", id });
      toast.success("Preview revoked.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not end session.");
    } finally {
      router.refresh();
      setPending(false);
    }
  }

  function edit(row?: Staff, revoke = false) {
    setEmail(row?.email ?? "");
    setTargetId(row?.user_id ?? null);
    setRole(revoke ? null : (row?.role ?? "support"));
    setRevoking(revoke);
    document.getElementById("staff-grant")?.scrollIntoView({ block: "center" });
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
      <div className="space-y-5">
        <section className="rounded-2xl border bg-card">
          <h2 className="p-5 font-semibold">Team · {staff.length}</h2>
          {staff.map((row) => (
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3"
              key={row.user_id}
            >
              <div className="min-w-0 flex-1">
                <p className="break-all text-sm font-medium">{row.email}</p>
                <p className="flex items-center gap-1 text-xs capitalize text-muted-foreground">
                  {row.role}
                  <AdminInfo label={row.role + " permissions"} text={descriptions[row.role]} />
                </p>
              </div>
              {row.user_id === actorId ? (
                <span className="text-xs text-muted-foreground">You</span>
              ) : (
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" onClick={() => edit(row)}>
                    Change role
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    onClick={() => edit(row, true)}
                  >
                    Revoke
                  </Button>
                </div>
              )}
            </div>
          ))}
        </section>
        <section className="rounded-2xl border bg-card">
          <div className="flex items-center justify-between gap-2 p-5">
            <h2 className="flex items-center gap-1 font-semibold">
              Active previews
              <AdminInfo
                label="Active previews"
                text="Sessions expire in 10 minutes. Revoke blocks further reads immediately. An open screen also checks access every 10 seconds."
              />
            </h2>
            <Button variant="outline" size="sm" onClick={() => router.refresh()}>
              Refresh
            </Button>
          </div>
          {!sessions.length && (
            <p className="px-5 pb-5 text-sm text-muted-foreground">No open read-only sessions.</p>
          )}
          {sessions.map((session) => (
            <div
              key={session.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3"
            >
              <div>
                <p className="break-all text-sm">
                  {staff.find((s) => s.user_id === session.staff_id)?.email ?? "Staff member"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {session.target_role} · Case {session.case_id.slice(0, 8)} · Ends{" "}
                  {formatDateTimeInIndia(session.expires_at)} IST
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => revokePreview(session.id)}
              >
                End session
              </Button>
            </div>
          ))}
          <Link href="/admin/audit" className="block border-t px-5 py-3 text-sm font-medium text-primary">
            Review audit history →
          </Link>
        </section>
      </div>
      <section id="staff-grant" className="space-y-4 rounded-2xl border bg-card p-5">
        <h2 className="flex items-center gap-1 font-semibold">
          {revoking ? "Revoke staff access" : "Assign a role"}
          <AdminInfo
            label="Changing access"
            text="Use a dedicated, verified staff login. This does not create a new account or send an invitation. Your own role cannot be changed here."
          />
        </h2>
        <AdminVerification
          key={(targetId ?? "new") + (revoking ? "revoke" : "grant")}
          submitLabel={revoking ? "Confirm revocation" : "Confirm role change"}
          onVerified={async () => {
            await change({ action: "grant", email, role, targetId });
            toast.success(revoking ? "Staff access revoked." : "Staff role updated.");
            edit();
            router.refresh();
          }}
        >
          <label className="block text-sm font-medium">
            Verified staff email
            <Input
              className="mt-1"
              type="email"
              required
              value={email}
              readOnly={targetId !== null}
              placeholder="staff@company.in"
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {!revoking && (
            <label className="block text-sm font-medium">
              Role
              <select
                value={role ?? ""}
                onChange={(e) => setRole(e.target.value as AdminRole)}
                className="mt-1 block w-full rounded-md border bg-background px-3 py-2 capitalize"
              >
                {ADMIN_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="rounded-xl bg-muted/60 p-3 text-sm">
            {role
              ? descriptions[role]
              : "This removes all admin permissions and revokes active previews. It does not delete the account."}
          </p>
        </AdminVerification>
        {email && (
          <Button size="sm" variant="ghost" onClick={() => edit()}>
            Cancel
          </Button>
        )}
      </section>
    </div>
  );
}
