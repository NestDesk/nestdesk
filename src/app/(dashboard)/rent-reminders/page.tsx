"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlarmClock, AlertCircle, Building2, CalendarClock, CalendarDays, CheckCircle2,
  ChevronLeft, ChevronRight, Clock3, Eye, Loader2, MessageCircle, Search, Send,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "../../../components/ui/dialog";
import { PortalLoading } from "../../../components/ui/portal-loading";
import { formatDateInIndia, formatDateTimeInIndia, toIndianDateString } from "../../../lib/date";
import {
  MAX_REMINDERS_PER_MONTH, REMINDER_COOLDOWN_HOURS, RENT_REMINDER_FOOTER,
  reminderBlock, reminderMessage, type RentReminder,
} from "../../../lib/messaging/rent-reminder-details";
import { cn } from "../../../lib/utils";
import "./reminders.css";

const endpoint = "/api/tenants/reminders";
const groups = [
  { key: "overdue", title: "Overdue", description: "Past the due date", icon: AlarmClock },
  { key: "due", title: "Due soon", description: "Due today or within 7 days", icon: CalendarClock },
  { key: "upcoming", title: "Upcoming", description: "Cycle hasn’t started", icon: CalendarDays },
] as const;
type Group = typeof groups[number]["key"];
type Queue = { today: string; reminders: RentReminder[] };
type Result = { tenantId: string; sent: boolean; reason?: string };

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2,
});

function groupOf(row: RentReminder, today: string): Group {
  return row.start > today ? "upcoming" : row.due < today ? "overdue" : "due";
}

function MessagePreview({ row }: { row: RentReminder }) {
  return (
    <div>
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent font-semibold text-accent-foreground">
          {row.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 break-words">
          <p className="text-sm font-semibold">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.phone || "No valid number"}{row.room && ` · Room ${row.room}`}</p>
        </div>
      </div>
      <div className="reminder-chat">
        <div className="reminder-bubble">
          <p className="whitespace-pre-line">{reminderMessage(row)}</p>
          <p className="mt-3 text-xs text-muted-foreground">{RENT_REMINDER_FOOTER}</p>
        </div>
      </div>
      {!row.upi && <p className="px-4 pt-3 text-xs text-warning">No UPI ID saved for this property.</p>}
    </div>
  );
}

function ReminderListRow({ row, today, blocked, selected, focused, onToggle, onPreview }: {
  row: RentReminder;
  today: string;
  blocked: string | null;
  selected: boolean;
  focused: boolean;
  onToggle: () => void;
  onPreview: () => void;
}) {
  return (
    <li className="reminder-row" data-focused={focused} data-selected={selected}>
      <label className="grid min-h-11 cursor-pointer place-items-center has-[:disabled]:cursor-not-allowed">
        <input type="checkbox" aria-label={`Select ${row.name}`} disabled={!!blocked}
          checked={selected} onChange={onToggle} />
      </label>
      <button className="reminder-details" onClick={onPreview} aria-label={`Preview reminder for ${row.name}`}>
        <span className="reminder-person">
          <strong className="font-semibold">{row.name}</strong>
          <span className="reminder-meta">{row.property}{row.room && ` · Room ${row.room}`}</span>
        </span>
        <span className="reminder-period">
          <span>{formatDateInIndia(row.start)} – {formatDateInIndia(row.end)}</span>
          <span className={cn("reminder-meta", row.due < today && "text-destructive", row.due === today && "text-warning")}>
            {row.due === today ? "Due today" : `Due ${formatDateInIndia(row.due)}`}
          </span>
        </span>
        <span className="reminder-amount">
          <strong className="font-semibold">{currency.format(row.amount)}</strong>
          <span className={cn("reminder-meta", blocked && "text-warning")}>
            {blocked ?? `${MAX_REMINDERS_PER_MONTH - row.count} of ${MAX_REMINDERS_PER_MONTH} left`}
          </span>
        </span>
        <Eye aria-hidden="true" className="reminder-eye size-4" />
      </button>
    </li>
  );
}

export default function RentRemindersPage() {
  const [data, setData] = useState<Queue | null>(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [group, setGroup] = useState<Group | null>(null);
  const [query, setQuery] = useState("");
  const [property, setProperty] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [focusId, setFocusId] = useState("");
  const previewPanel = useRef<HTMLElement>(null);
  const [review, setReview] = useState<RentReminder[]>([]);
  const [index, setIndex] = useState(0);
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError("");
      try {
        const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const queue: Queue = await response.json();
        if (controller.signal.aborted) return;
        queue.reminders.sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
        setData(queue);
        setNow(Date.now());
      } catch {
        if (!controller.signal.aborted) setError("Could not load rent reminders.");
      }
    }
    void load();
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
      if (data && data.today !== toIndianDateString()) {
        setSelected([]);
        setRefresh((value) => value + 1);
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [data]);

  function resetSelection() {
    setFocusId("");
    setSelected([]);
  }

  function openReview(rows: RentReminder[]) {
    setResults(null);
    setIndex(0);
    setReview(rows);
  }

  async function send() {
    setSending(true);
    const outcome: Result[] = [];
    // Keep each server request small, even when the owner selects the entire queue.
    for (let offset = 0; offset < review.length; offset += 10) {
      const batch = review.slice(offset, offset + 10);
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenantIds: batch.map((row) => row.tenantId),
            previews: Object.fromEntries(batch.map((row) => [row.tenantId, {
              phone: row.phone, message: reminderMessage(row),
            }])),
          }),
        });
        if (!response.ok) throw new Error();
        const body: { results: Result[] } = await response.json();
        outcome.push(...body.results);
      } catch {
        outcome.push(...batch.map(({ tenantId }) => ({
          tenantId, sent: false, reason: "Status unknown. Check reminder history before retrying.",
        })));
      }
    }
    setResults(outcome);
    setSending(false);
    setSelected([]);
    setRefresh((value) => value + 1);
  }

  const today = data?.today ?? "";
  const reminders = data?.reminders ?? [];
  const properties = new Map(reminders.map((row) => [row.hostelId, row.property]));
  const search = query.trim().toLowerCase();
  const filtered = reminders.filter((row) => (!property || row.hostelId === property) &&
    [row.name, row.room, row.phone, row.property].some((value) => value?.toLowerCase().includes(search)));
  const counts = { overdue: 0, due: 0, upcoming: 0 };
  for (const row of filtered) counts[groupOf(row, today)]++;
  const active = group ?? groups.find(({ key }) => counts[key])?.key ?? "due";
  const rows = filtered.filter((row) => groupOf(row, today) === active);
  const available = rows.filter((row) => !reminderBlock(row, now));
  const recipients = available.filter((row) => selected.includes(row.tenantId));
  const focused = rows.find((row) => row.tenantId === focusId) ?? rows[0];
  const blocked = focused && reminderBlock(focused, now);
  const allSelected = available.length > 0 && recipients.length === available.length;
  const current = review[index];
  const sent = results?.filter((item) => item.sent).length ?? 0;

  function preview(row: RentReminder) {
    setFocusId(row.tenantId);
    if (!previewPanel.current?.offsetWidth) openReview([row]);
  }

  return (
    <>
      {error ? (
        <div role="alert" className="reminder-empty">
          <AlertCircle /><p>{error}</p>
          <Button variant="outline" onClick={() => setRefresh((value) => value + 1)}>Try again</Button>
        </div>
      ) : !data ? <PortalLoading layout="list" /> : !reminders.length ? (
        <div className="reminder-empty">
          <CalendarDays className="text-primary" />
          <h2 className="font-semibold">No billing cycles to show</h2>
          <p>Active tenants with a rent start date and an agreed monthly rent will appear here.</p>
        </div>
      ) : (
        <div className="reminder-workspace">
          <div className="reminder-groups" role="group" aria-label="Filter by billing cycle">
            {groups.map(({ key, title, description, icon: Icon }) => (
              <button key={key} data-group={key} aria-pressed={active === key}
                onClick={() => { setGroup(key); resetSelection(); }}>
                <span className="reminder-icon"><Icon className="size-5" /></span>
                <span className="reminder-group-name">{title}</span>
                <span className="reminder-group-count">{counts[key]}</span>
                <span className="reminder-group-description">{description}</span>
              </button>
            ))}
          </div>

          <div className="reminder-columns">
            <section className="reminder-panel min-w-0" aria-label="Tenant reminders">
              <div className="reminder-filters">
                <label>
                  <Search />
                  <input type="search" placeholder="Search name, room or phone" aria-label="Search name, room or phone"
                    value={query} onChange={(e) => { setQuery(e.target.value); resetSelection(); }} />
                </label>
                <label>
                  <Building2 />
                  <select aria-label="Property" value={property} onChange={(e) => {
                    setProperty(e.target.value); setGroup(null); resetSelection();
                  }}>
                    <option value="">All properties</option>
                    {[...properties].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>
              </div>

              {rows.length ? (
                <>
                  <div className="reminder-selection">
                    <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
                      <input type="checkbox" checked={allSelected} disabled={!available.length}
                        aria-label="Select all available reminders"
                        ref={(el) => { if (el) el.indeterminate = !!recipients.length && !allSelected; }}
                        onChange={() => setSelected(allSelected ? [] : available.map((row) => row.tenantId))} />
                      {recipients.length ? `${recipients.length} selected` : "Select all"}
                    </label>
                    <Button size="sm" disabled={!recipients.length} onClick={() => openReview(recipients)}>
                      <Send />Review &amp; send
                    </Button>
                  </div>
                  <div className="reminder-head" aria-hidden="true">
                    <span>Tenant</span><span>Billing period</span><span className="text-right">Agreed rent</span>
                  </div>
                  <ul className="divide-y" role="list">
                    {rows.map((row) => (
                      <ReminderListRow key={row.tenantId} row={row} today={today}
                        blocked={reminderBlock(row, now)} selected={selected.includes(row.tenantId)}
                        focused={focused === row} onPreview={() => preview(row)}
                        onToggle={() => {
                          setFocusId(row.tenantId);
                          setSelected((ids) => ids.includes(row.tenantId)
                            ? ids.filter((id) => id !== row.tenantId) : [...ids, row.tenantId]);
                        }} />
                    ))}
                  </ul>
                </>
              ) : (
                <div className="reminder-empty border-0">
                  <Search />
                  <p>{filtered.length ? "No tenants in this group. Try another billing cycle." : "No tenants match these filters."}</p>
                  <Button variant="outline" size="sm" onClick={() => {
                    setProperty(""); setGroup(null); setQuery(""); resetSelection();
                  }}>Reset filters</Button>
                </div>
              )}
            </section>

            {focused && (
              <aside ref={previewPanel} className="reminder-panel reminder-preview">
                <h2 className="flex items-center gap-2 border-b px-4 py-3 text-sm font-semibold">
                  <MessageCircle className="size-[18px] text-primary" />WhatsApp preview
                </h2>
                <MessagePreview row={focused} />
                <div className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground">
                    <span>{focused.count} of {MAX_REMINDERS_PER_MONTH} sent this month</span>
                    {focused.lastSent && <span>Last sent {formatDateTimeInIndia(focused.lastSent, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>}
                  </div>
                  <Button className="w-full" variant="outline" disabled={!!blocked} onClick={() => openReview([focused])}>
                    {blocked ? <Clock3 /> : <Send />}{blocked ?? "Review this reminder"}
                  </Button>
                </div>
              </aside>
            )}
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Each reminder covers one month at the agreed rent. Payment is due 7 days after the cycle starts.
            {" "}Up to {MAX_REMINDERS_PER_MONTH} reminders per tenant each month, at least {REMINDER_COOLDOWN_HOURS} hours apart.
          </p>
        </div>
      )}

      <Dialog open={!!current} onOpenChange={(open) => { if (!open && !sending) setReview([]); }}>
        {current && (
          <DialogContent className={cn("flex flex-col gap-0 p-0 sm:p-0", sending && "[&>button]:hidden")}>
            <DialogHeader className="shrink-0 border-b py-4 pl-5 pr-12">
              <DialogTitle className="text-lg">{results ? "Reminder results" : "Review WhatsApp reminders"}</DialogTitle>
              <DialogDescription>
                {results ? `${sent} of ${review.length} submitted to WhatsApp. Delivery is not confirmed.`
                  : `${review.length} tenant${review.length === 1 ? "" : "s"} · ${current.start > today ? "Sending before the cycle starts" : "One personal message each"}`}
              </DialogDescription>
            </DialogHeader>
            {results ? (
              <ul className="min-h-0 max-h-[53dvh] divide-y overflow-y-auto px-5">
                {results.map(({ tenantId, sent: accepted, reason }, i) => (
                  <li className="flex items-center gap-3 py-3 text-sm" key={tenantId}>
                    {accepted ? <CheckCircle2 className="size-5 shrink-0 text-success" /> : <AlertCircle className="size-5 shrink-0 text-warning" />}
                    <div><p className="font-medium">{review[i].name}</p>
                      <p className="text-xs text-muted-foreground">{reason ?? "Submitted to WhatsApp"}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="min-h-0 overflow-y-auto">
                {review.length > 1 && (
                  <div className="flex items-center justify-between border-b px-4 py-1 text-sm">
                    <Button size="icon" variant="ghost" aria-label="Previous recipient" disabled={!index} onClick={() => setIndex(index - 1)}><ChevronLeft /></Button>
                    <span>Message {index + 1} of {review.length}</span>
                    <Button size="icon" variant="ghost" aria-label="Next recipient" disabled={index === review.length - 1} onClick={() => setIndex(index + 1)}><ChevronRight /></Button>
                  </div>
                )}
                <MessagePreview row={current} />
                {reminderBlock(current, now) && <p className="px-4 pt-3 text-sm text-warning">{reminderBlock(current, now)}</p>}
              </div>
            )}
            <DialogFooter className="shrink-0 flex-row justify-end p-4">
              <Button variant="outline" disabled={sending} onClick={() => setReview([])}>{results ? "Done" : "Cancel"}</Button>
              {!results && (
                <Button disabled={sending || review.some((row) => reminderBlock(row, now))} onClick={send}>
                  {sending ? <Loader2 className="animate-spin" /> : <Send />}
                  {sending ? "Sending…" : review.length === 1 ? "Send reminder" : `Send ${review.length} reminders`}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
