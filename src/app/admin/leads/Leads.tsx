"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AdminInfo } from "../../../components/admin/AdminInfo";
import { Heading, input, panel, primary, Unavailable } from "../../../components/admin/AdminUI";
import { formatDateInIndia, toIndianDateString } from "../../../lib/date";

type Lead = {
  id: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  institution_name: string | null;
  property_count: number | null;
  tenant_count: number | null;
  preferred_timeline: string | null;
  request_type: string;
  status: string;
  created_at: string;
  updated_at: string;
  assigned: boolean;
  mine: boolean;
  follow_up_on: string | null;
};
type ResponseData = { counts: Record<string, number>; total: number; leads: Lead[] };

export function Leads({ initial, manage }: { initial: string; manage: boolean }) {
  const [data, setData] = useState<ResponseData | null>(null);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState("");
  const router = useRouter();
  const seq = useRef(0);

  const load = useCallback(async () => {
    const request = ++seq.current;
    const params = new URLSearchParams({ limit: "24", offset: String((page - 1) * 24) });
    if (initial !== "all") params.set("status", initial);
    setFailed(false);
    setData(null);
    try {
      const res = await fetch("/api/admin/leads?" + params);
      if (!res.ok) throw new Error();
      const payload = (await res.json()) as ResponseData;
      if (seq.current !== request) return;
      if (page > 1 && !payload.leads.length) setPage(page - 1);
      else setData(payload);
    } catch {
      if (seq.current === request) setFailed(true);
    }
  }, [initial, page]);
  useEffect(() => {
    void load();
    return () => {
      seq.current++;
    };
  }, [load]);

  async function save(lead: Lead, form: FormData) {
    setSaving(lead.id);
    try {
      const res = await fetch("/api/admin/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: lead.id,
          version: lead.updated_at,
          status: form.get("status"),
          followUp: form.get("followUp") || null,
          claim: form.has("claim"),
        }),
      });
      if (!res.ok) throw new Error();
      toast.success("Lead updated.");
      await load();
    } catch {
      toast.error("Could not save. Refresh to check the latest assignment and status.");
    } finally {
      setSaving("");
    }
  }
  return (
    <div className="space-y-5">
      <Heading
        title="Sales leads"
        description="Demo requests, institution enquiries, assignments and follow-ups."
        help="A closed enquiry is not necessarily a paying account. Lead counts include every page, not just visible records."
      >
        <button className={input} onClick={load}>
          Refresh
        </button>
      </Heading>
      {failed ? (
        <Unavailable>Could not load leads. Check the operations migration and try again.</Unavailable>
      ) : !data ? (
        <p role="status">Loading leads…</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {["all", ...Object.keys(data.counts)].map((s) => (
              <button
                key={s}
                aria-pressed={s === initial}
                className={`rounded-xl border px-3 py-2 text-sm capitalize ${s === initial ? "bg-accent text-primary" : "bg-card hover:bg-muted"}`}
                onClick={() => {
                  setPage(1);
                  router.replace(s === "all" ? "/admin/leads" : "/admin/leads?status=" + s);
                }}
              >
                {s} · {data.counts[s] ?? Object.values(data.counts).reduce((a, b) => a + b, 0)}
              </button>
            ))}
            <AdminInfo
              label="Lead stages"
              text="Fresh: not contacted. Contacted: conversation in progress. Closed: concluded. Rejected: not a fit. Select a stage to filter all enquiries."
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.leads.map((lead) => {
              const locked = lead.assigned && !lead.mine && !manage;
              return (
                <article key={lead.id} className={panel + " flex flex-col gap-3 p-4 text-sm"}>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold">{lead.institution_name || lead.contact_name}</h2>
                    <span className="rounded-lg bg-accent px-2 py-1 text-xs capitalize text-accent-foreground">
                      {lead.status}
                    </span>
                  </div>
                  <div className="text-xs leading-relaxed text-muted-foreground">
                    <p className="mb-1 font-medium text-primary">{lead.request_type === "demo" ? "Demo request" : "Institution enquiry"}</p>
                    <p>
                      {lead.contact_name} · {formatDateInIndia(lead.created_at)}
                    </p>
                    <p>
                      {lead.contact_email} · {lead.contact_phone}
                    </p>
                    {lead.request_type !== "demo" && <p>
                      {lead.property_count ?? "—"} properties · {lead.tenant_count ?? "—"} tenants ·{" "}
                      {lead.preferred_timeline || "No timeline"}
                    </p>}
                  </div>
                  {lead.follow_up_on && lead.follow_up_on < toIndianDateString() && (
                    <span className="text-xs font-medium text-destructive">Follow-up overdue</span>
                  )}
                  <form action={(form) => save(lead, form)} className="mt-auto border-t pt-3">
                    <fieldset disabled={locked || !!saving} className="grid min-w-0 gap-2">
                      <label className="grid gap-1 text-xs">
                        Stage
                        <select className={input} name="status" defaultValue={lead.status}>
                          {Object.keys(data.counts).map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1 text-xs">
                        Follow up on
                        <input
                          className={input}
                          type="date"
                          name="followUp"
                          defaultValue={lead.follow_up_on ?? ""}
                        />
                      </label>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-xs">
                          <input type="checkbox" name="claim" defaultChecked={lead.mine} />
                          {locked ? "Assigned to teammate" : "Assign to me"}
                        </label>
                        <button className={primary}>{saving === lead.id ? "Saving…" : "Save"}</button>
                      </div>
                    </fieldset>
                    {lead.assigned && !lead.mine && manage && (
                      <p className="text-xs text-muted-foreground">
                        Saving unchecked releases this lead. Check to take ownership.
                      </p>
                    )}
                  </form>
                </article>
              );
            })}
          </div>
          {!data.total && <p className="text-sm text-muted-foreground">No leads in this stage.</p>}
          <div className="flex items-center justify-end gap-3 text-sm">
            <button className={input} disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            {page} / {Math.max(1, Math.ceil(data.total / 24))}
            <button className={input} disabled={page * 24 >= data.total} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}
