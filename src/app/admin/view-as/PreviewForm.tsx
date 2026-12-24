"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Eye, LogOut, ShieldCheck } from "lucide-react";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { AdminVerification } from "../../../components/admin/AdminVerification";
import { Button } from "../../../components/ui/button";
import type { PreviewSnapshot, PreviewTarget } from "../../../lib/admin/preview";
import { casePageLink } from "../../../lib/admin/cases";

type Session = { id: string; expiresAt: string; snapshot: PreviewSnapshot };
type Props = {
  heading: string;
  property: string;
  target: PreviewTarget;
  cases: { id: string; title: string }[];
  selected?: string;
  back: string;
};

async function request(body: object, keepalive = false) {
  const response = await fetch("/api/admin/view-as", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify(body),
    keepalive,
    signal: keepalive ? undefined : AbortSignal.timeout(10000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error ?? "Preview access unavailable.");
  return result;
}

export function PreviewForm({ heading, property, target, cases, selected, back }: Props) {
  const router = useRouter();
  const [caseId, setCaseId] = useState(selected ?? (cases.length === 1 ? cases[0].id : ""));
  const [reason, setReason] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!session) return;
    let disposed = false;
    const deadline = Date.parse(session.expiresAt);
    function stop(message: string) {
      if (!disposed) {
        setSession(null);
        setStatus(message);
      }
    }
    function tick() {
      const time = Math.ceil((deadline - Date.now()) / 1000);
      if (time <= 0) stop("Your read-only preview expired.");
      else setRemaining(time);
    }
    async function verify() {
      try {
        await request({ action: "check", id: session!.id });
        if (!disposed && !document.hidden && Date.now() < deadline) setHidden(false);
      } catch {
        stop("The preview ended or access could not be confirmed.");
      }
    }
    function visibility() {
      if (document.hidden) setHidden(true);
      else {
        tick();
        void verify();
      }
    }
    function onHide() {
      stop("The preview closed when you left this page.");
    }
    tick();
    const clock = setInterval(tick, 1000);
    const check = setInterval(verify, 10000);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", onHide);
    return () => {
      disposed = true;
      clearInterval(clock);
      clearInterval(check);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", onHide);
      void request({ action: "end", id: session.id }, true).catch(() => undefined);
    };
  }, [session]);

  async function open() {
    const result: Session = await request({ action: "start", target, caseId, reason });
    const seconds = Math.ceil((Date.parse(result.expiresAt) - Date.now()) / 1000);
    if (!(seconds > 0)) throw new Error("Preview expired. Check your device time.");
    setRemaining(seconds);
    setHidden(document.hidden);
    setSession(result);
  }

  if (!session)
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Link href={back} className="text-sm font-medium text-primary">
          ← Return to {target.role}
        </Link>
        <section className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
          <div>
            <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-primary">
              <Eye className="size-4" /> Read-only support
              <AdminInfo
                label="Read-only preview"
                text="Reconstructs selected dashboard information without logging in as the customer. No changes, messages, files or payments are available. Access is recorded."
              />
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">View as {heading}</h1>
            <p className="mt-1 text-sm capitalize text-muted-foreground">
              {target.role} · {property} · 10 minutes
            </p>
          </div>
          {status && (
            <p role="status" className="rounded-lg bg-muted p-3 text-sm">
              {status}
            </p>
          )}
          <AdminVerification submitLabel="Open read-only preview" onVerified={open}>
            <div>
              <div className="flex items-center gap-1">
                <label htmlFor="case" className="text-sm font-medium">
                  Support case
                </label>
                <AdminInfo
                  label="Case scope"
                  text="Only open cases linked to this exact account are eligible. Support staff must first claim the case."
                />
              </div>
              <select
                id="case"
                required
                value={caseId}
                onChange={(event) => setCaseId(event.target.value)}
                className="mt-1 block w-full rounded-md border bg-background p-2 text-sm"
              >
                <option value="">Select a case</option>
                {cases.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.title} · {row.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </div>
            <label className="block text-sm font-medium">
              Reason
              <select
                required
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="mt-1 block w-full rounded-md border bg-background p-2 font-normal"
              >
                <option value="">Select a support reason</option>
                <option value="billing">Investigate a billing discrepancy</option>
                <option value="access">Check portal access</option>
                <option value="display">Investigate a display issue</option>
              </select>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" required className="mt-1" />I have documented authorization for this
              support request.
            </label>
          </AdminVerification>
        </section>
      </div>
    );

  const { snapshot } = session;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-50 p-4 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 shrink-0" />
          <div className="text-sm">
            <p className="font-semibold">Viewing {snapshot.name} · Read only</p>
            <p>
              {snapshot.property} ·{" "}
              <span className="tabular-nums">
                {String(Math.floor(remaining / 60)).padStart(2, "0")}:
                {String(remaining % 60).padStart(2, "0")}
              </span>{" "}
              remaining
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setSession(null);
            router.replace(casePageLink(caseId));
          }}
        >
          <LogOut className="mr-1 size-4" /> Exit to case
        </Button>
      </div>
      {hidden ? (
        <p role="status">Rechecking session access…</p>
      ) : (
        <section className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold">
              {target.role === "owner" ? "Property overview" : "My stay"}
              <AdminInfo
                label="Dashboard snapshot"
                text="A limited reconstruction using current portal data. Contact details, documents, other customers and interactive controls are hidden."
              />
            </h1>
            <p className="text-sm text-muted-foreground">
              Dashboard snapshot at session start · Private details and actions excluded
            </p>
          </div>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {snapshot.facts.map(([label, value]) => (
              <div key={label} className="rounded-xl bg-muted/50 p-4">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-semibold capitalize tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {snapshot.receipts && (
            <div>
              <h2 className="flex items-center gap-1 font-semibold">
                Recent payments
                <AdminInfo
                  label="Recent payments"
                  text="Up to five payment records for this stay. Payment date and the rent period covered can differ."
                />
              </h2>
              {!snapshot.receipts.length && (
                <p className="text-sm text-muted-foreground">No payment history for this stay.</p>
              )}
              {snapshot.receipts.map((receipt, index) => (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-b py-3 text-sm"
                  key={index}
                >
                  <div>
                    {receipt.date}
                    <p className="text-xs text-muted-foreground">{receipt.period}</p>
                  </div>
                  <div className="text-right">
                    {receipt.amount}
                    <p className="text-xs capitalize text-muted-foreground">{receipt.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
