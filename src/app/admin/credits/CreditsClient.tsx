"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Clock, Plus, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { Heading, panel, Unavailable } from "../../../components/admin/AdminUI";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { formatDateTimeInIndia } from "../../../lib/date";
import { formatPlanAmount as money } from "../../../lib/subscriptions";

type Owner = {
  id: string;
  full_name: string;
  email: string | null;
  phone?: string | null;
  plan: string;
  unused_credit_paise: number;
  hostel_count: number;
  active_tenant_count: number;
};
const labels = {
  admin_credit_added: "Credit added",
  admin_credit_reversed: "Credit reversed",
  credit_used: "Credit used",
  downgrade_credit_added: "Downgrade credit",
};
type Entry = {
  id: string;
  event_type: keyof typeof labels;
  amount_paise: number;
  balance_before: number;
  balance_after: number;
  note: string | null;
  reversal_of: string | null;
  payment_order_id: string | null;
  created_by: string | null;
  created_at: string;
};
const limit = 25;
const reversalHelp =
  "An equal debit is recorded against the original grant. No record is deleted. Only unreversed admin credits with sufficient available balance can be reversed.";

export function CreditsClient({
  ownerId,
  canInspectOwners,
  children,
}: {
  ownerId?: string;
  canInspectOwners: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(ownerId ?? "");
  const [offset, setOffset] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{ owners: Owner[]; total: number } | null>(null);
  const [lookupError, setLookupError] = useState("");
  const [selected, setSelected] = useState<Owner | null>(null);
  const [adjust, setAdjust] = useState<"add" | Entry | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLookupError("");
    setResult(null);
    const timer = setTimeout(
      async () => {
        try {
          const res = await fetch("/api/admin/owners", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({ search: search.trim(), limit, offset }),
          });
          if (!res.ok) throw new Error();
          const data: { owners: Owner[]; total: number } = await res.json();
          if (controller.signal.aborted) return;
          if (offset && offset >= data.total) {
            setOffset(Math.max(0, Math.ceil(data.total / limit) - 1) * limit);
            return;
          }
          setResult(data);
        } catch {
          if (!controller.signal.aborted)
            setLookupError("Owner balances are unavailable. Check your search or refresh.");
        }
      },
      search && search !== ownerId ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [offset, search, refresh, ownerId]);

  function open(owner: Owner, action: "add" | null) {
    setSelected(owner);
    setAdjust(action);
  }

  function close() {
    setSelected(null);
    setAdjust(null);
  }

  function committed(balance: number) {
    if (!selected) return;
    router.refresh();
    setSelected({ ...selected, unused_credit_paise: balance });
    setResult(
      (previous) =>
        previous && {
          ...previous,
          owners: previous.owners.map((owner) =>
            owner.id === selected.id ? { ...owner, unused_credit_paise: balance } : owner,
          ),
        },
    );
    setAdjust(null);
  }

  return (
    <div className="space-y-5">
      <Heading
        title="Account credits"
        description="Review balances and record adjustments to NestDesk subscription credit."
        help="These are regular owner credits, not rent or new cash. Welcome promotions are separate. Every addition and reversal requires a reason and is recorded in the ledger."
      >
        <Link href="/admin/subscriptions?view=credits" className="text-sm font-medium text-primary">
          Credit-only plans →
        </Link>
      </Heading>
      {children}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 max-w-md flex-1">
          <Search
            aria-hidden
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={search}
            maxLength={254}
            aria-label="Search owner accounts"
            autoComplete="off"
            placeholder="Search by name, email, mobile or owner ID"
            className="pl-9"
            onChange={(event) => {
              setSearch(event.target.value);
              setOffset(0);
            }}
          />
        </div>
        <AdminInfo
          label="Owner lookup"
          text="Search all accounts. Use an exact owner ID if names are similar. Contacts remain masked; search terms are not added to the URL."
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Refresh balances"
          onClick={() => {
            router.refresh();
            setRefresh((n) => n + 1);
          }}
        >
          <RefreshCw className="size-4" aria-hidden />
        </Button>
        {ownerId && (
          <Link href="/admin/credits" className="text-sm text-primary">
            All owners
          </Link>
        )}
      </div>
      {lookupError ? (
        <Unavailable>{lookupError}</Unavailable>
      ) : !result ? (
        <p role="status">Loading accounts…</p>
      ) : (
        <section className={panel}>
          <div className="overflow-x-auto" tabIndex={0}>
            <table className="data-records w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Owner</th>
                  <th className="px-4 py-3 font-medium">
                    Plan{" "}
                    <AdminInfo
                      label="Plan"
                      text="Current access, including valid grace periods. A paid plan does not necessarily mean the owner paid cash."
                    />
                  </th>
                  <th className="px-4 py-3 font-medium">
                    Portfolio{" "}
                    <AdminInfo
                      label="Portfolio"
                      text="All properties and current non-deleted active stays on the owner account."
                    />
                  </th>
                  <th className="px-4 py-3 font-medium">
                    Available credit{" "}
                    <AdminInfo
                      label="Available credit"
                      text="Regular balance available toward subscription purchases. Welcome credit is tracked separately."
                    />
                  </th>
                  <th className="px-4 py-3 font-medium">
                    Actions{" "}
                    <AdminInfo
                      label="Credit actions"
                      text="Review history before adding credit. To correct an existing manual grant, open its history and choose Reverse."
                    />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {result.owners.map((owner) => (
                  <tr key={owner.id} className="hover:bg-muted/30">
                    <td data-label="Owner" className="px-4 py-3">
                      <Link
                        href={
                          canInspectOwners
                            ? "/admin/owners/" + owner.id
                            : "/admin/subscriptions?owner=" + owner.id
                        }
                        prefetch={false}
                        className="font-medium text-primary hover:underline"
                      >
                        {owner.full_name}
                      </Link>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {[owner.email, owner.phone, owner.id.slice(0, 8)].filter(Boolean).join(" · ")}
                      </p>
                    </td>
                    <td data-label="Plan" className="px-4 py-3 capitalize">
                      {owner.plan}
                    </td>
                    <td data-label="Portfolio" className="px-4 py-3 text-xs text-muted-foreground">
                      {owner.hostel_count} properties · {owner.active_tenant_count} active stays
                    </td>
                    <td data-label="Available credit" className="px-4 py-3 font-semibold tabular-nums">
                      {money(owner.unused_credit_paise)}
                    </td>
                    <td data-label="Actions" className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => open(owner, null)}>
                          <Clock aria-hidden /> History
                        </Button>
                        <Button size="sm" onClick={() => open(owner, "add")}>
                          <Plus aria-hidden /> Add credit
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!result.total && (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No matching owners.</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs">
            <p aria-live="polite">
              {result.total ? offset + 1 : 0}–{offset + result.owners.length} of {result.total} owners
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!offset}
                onClick={() => setOffset(offset - limit)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + limit >= result.total}
                onClick={() => setOffset(offset + limit)}
              >
                Next
              </Button>
            </div>
          </div>
        </section>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(isOpen) => {
          if (!isOpen && !saving) close();
        }}
      >
        {selected && (
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>
                {adjust ? (adjust === "add" ? "Add credit" : "Reverse credit") : "Credit history"}
              </DialogTitle>
              <DialogDescription>
                {selected.full_name} · {selected.email ?? selected.id.slice(0, 8)} ·{" "}
                {money(selected.unused_credit_paise)} available
              </DialogDescription>
            </DialogHeader>
            {adjust ? (
              <Adjustment
                owner={selected}
                original={adjust === "add" ? null : adjust}
                cancel={() => setAdjust(null)}
                saving={saving}
                setSaving={setSaving}
                committed={committed}
              />
            ) : (
              <History owner={selected} setAdjust={setAdjust} />
            )}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

function History({ owner, setAdjust }: { owner: Owner; setAdjust: (action: "add" | Entry) => void }) {
  const [items, setItems] = useState<Entry[] | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [shown, setShown] = useState(20);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    setItems(null);
    async function load() {
      try {
        const res = await fetch("/api/admin/credits/history?ownerId=" + owner.id, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) throw new Error();
        const data: { history: Entry[] } = await res.json();
        if (!controller.signal.aborted) setItems(data.history);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [owner.id, reload]);

  if (error)
    return (
      <Unavailable>
        Credit history is unavailable.{" "}
        <button className="underline" onClick={() => setReload((n) => n + 1)}>
          Retry
        </button>
      </Unavailable>
    );
  if (!items) return <p role="status">Loading history…</p>;
  const reversed = new Set(items.map((item) => item.reversal_of).filter(Boolean));
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm">
          {items.length} entries{" "}
          <AdminInfo
            label="Ledger"
            text="Newest entries first. A reversed grant remains in the ledger alongside its balancing debit. Times are shown in IST."
          />
        </div>
        <Button variant="outline" size="sm" onClick={() => setAdjust("add")}>
          <Plus aria-hidden /> Add credit
        </Button>
      </div>
      {!items.length && (
        <p className="py-6 text-center text-sm text-muted-foreground">No credit transactions recorded.</p>
      )}
      {items.slice(0, shown).map((entry) => {
        const debit = entry.event_type === "credit_used" || entry.event_type === "admin_credit_reversed";
        const canReverse = entry.event_type === "admin_credit_added" && !reversed.has(entry.id);
        return (
          <article key={entry.id} className="space-y-2 rounded-xl border p-3 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center justify-between gap-2 font-medium text-foreground">
              <span>
                {labels[entry.event_type]} {reversed.has(entry.id) && "· Reversed"}
              </span>
              <strong className="text-sm tabular-nums">
                {debit ? "−" : "+"}
                {money(entry.amount_paise)}
              </strong>
            </div>
            <p>
              {formatDateTimeInIndia(entry.created_at)} IST · {money(entry.balance_before)} →{" "}
              {money(entry.balance_after)}
            </p>
            {entry.note && <p className="break-words text-foreground">{entry.note}</p>}
            <details className="break-all">
              <summary className="cursor-pointer">References</summary>
              <p>Entry: {entry.id}</p>
              {entry.reversal_of && <p>Reverses: {entry.reversal_of}</p>}
              {entry.created_by && <p>Recorded by: {entry.created_by}</p>}
              {entry.payment_order_id && (
                <Link
                  href={"/admin/subscriptions?order=" + entry.payment_order_id}
                  className="text-primary hover:underline"
                >
                  Order: {entry.payment_order_id}
                </Link>
              )}
            </details>
            {canReverse && (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive"
                  onClick={() => setAdjust(entry)}
                  disabled={entry.amount_paise > owner.unused_credit_paise}
                >
                  Reverse
                </Button>
                <AdminInfo label="Reverse credit" text={reversalHelp} />
                {entry.amount_paise > owner.unused_credit_paise && <span>Insufficient balance</span>}
              </div>
            )}
          </article>
        );
      })}
      {shown < items.length && (
        <Button variant="outline" onClick={() => setShown(shown + 20)}>
          Show more
        </Button>
      )}
    </div>
  );
}

function Adjustment({
  owner,
  original,
  cancel,
  saving,
  setSaving,
  committed,
}: {
  owner: Owner;
  original: Entry | null;
  cancel: () => void;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  committed: (balance: number) => void;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [requestId, setRequestId] = useState<string | null>(null);
  const paise = original?.amount_paise ?? Math.round(Number(amount) * 100);
  const validAmount = original || (/^\d+(?:\.\d{1,2})?$/.test(amount) && paise >= 100 && paise <= 10_000_000);
  const after = owner.unused_credit_paise + (original ? -paise : paise);
  const valid = validAmount && after >= 0 && note.trim().length >= 4 && note.trim().length <= 500;

  async function confirm() {
    if (!requestId || !valid || saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerId: owner.id,
          requestId,
          note: note.trim(),
          ...(original ? { reverseId: original.id } : { amountPaise: paise }),
        }),
      });
      const data: { success?: boolean; newBalancePaise?: number; error?: string } = await response.json();
      if (!response.ok || !data.success || typeof data.newBalancePaise !== "number") {
        setError(
          data.error || "Could not verify the adjustment. Check history before creating a new request.",
        );
        return;
      }
      toast.success(original ? "Credit reversed. Original entry retained." : "Credit added.");
      committed(data.newBalancePaise);
    } catch {
      setError(
        "The response was interrupted. Retry this same request or check history before creating another adjustment.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="space-y-4">
        {original ? (
          <div className="rounded-xl border p-3 text-sm">
            <p>
              Reverse {money(paise)} added on {formatDateTimeInIndia(original.created_at)} IST{" "}
              <AdminInfo label="Reversal" text={reversalHelp} />
            </p>
            <p className="mt-1 break-words text-xs text-muted-foreground">{original.note}</p>
            <p className="mt-1 break-all text-xs text-muted-foreground">Original: {original.id}</p>
          </div>
        ) : (
          <div>
            <div className="mb-1 flex items-center gap-1">
              <Label htmlFor="credit-amount">Amount (₹)</Label>
              <AdminInfo
                label="Credit amount"
                text="Enter ₹1 to ₹1,00,000 with at most two decimal places. This increases the owner’s regular credit, not their welcome grant."
              />
            </div>
            <Input
              id="credit-amount"
              inputMode="decimal"
              value={amount}
              placeholder="e.g. 500.00"
              maxLength={9}
              readOnly={!!requestId}
              onChange={(e) => setAmount(e.target.value)}
            />
            {amount && !validAmount && (
              <p className="mt-1 text-xs text-destructive">Use ₹1–₹1,00,000 and up to two decimal places.</p>
            )}
          </div>
        )}
        <div>
          <div className="mb-1 flex items-center gap-1">
            <Label htmlFor="credit-note">Reason (required)</Label>
            <AdminInfo
              label="Adjustment reason"
              text="Use a clear reason, 4–500 characters. The owner can read this note. Do not include confidential case details or credentials."
            />
          </div>
          <textarea
            className="min-h-20 w-full rounded-xl border bg-background px-3 py-2 text-sm"
            id="credit-note"
            required
            maxLength={500}
            minLength={4}
            value={note}
            readOnly={!!requestId}
            onChange={(e) => setNote(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Visible to the owner · {note.trim().length}/500 characters · Minimum 4
          </p>
        </div>
        {validAmount && (
          <div className="rounded-xl bg-muted p-3 text-sm">
            <p>
              Estimated balance: {money(owner.unused_credit_paise)} → <strong>{money(after)}</strong>
            </p>
            {requestId && (
              <p className="mt-2 text-xs">
                Confirm this {original ? "reversal" : "grant"} for {owner.full_name} · {owner.id}.
              </p>
            )}
          </div>
        )}
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" disabled={saving} onClick={cancel}>
          Back to history
        </Button>
        {requestId && !error && (
          <Button variant="outline" disabled={saving} onClick={() => setRequestId(null)}>
            Edit
          </Button>
        )}
        {requestId ? (
          <Button
            variant={original ? "destructive" : "default"}
            disabled={!valid || saving}
            onClick={confirm}
          >
            {saving
              ? "Confirming…"
              : error
                ? "Retry same request"
                : original
                  ? "Confirm reversal"
                  : "Confirm credit"}
          </Button>
        ) : (
          <Button disabled={!valid} onClick={() => setRequestId(crypto.randomUUID())}>
            Review adjustment
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
