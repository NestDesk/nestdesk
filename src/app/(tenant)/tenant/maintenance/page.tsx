"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  Loader2,
  LockKeyhole,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner } from "../../../../components/ui/alert-banner";
import { Badge } from "../../../../components/ui/badge";
import { Button } from "../../../../components/ui/button";
import { Card } from "../../../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../../components/ui/dialog";
import { Input } from "../../../../components/ui/input";
import { Label } from "../../../../components/ui/label";
import { AnimatePresence, Expansion, ListCard } from "../../../../components/ui/motion";
import { PortalLoading } from "../../../../components/ui/portal-loading";
import { Textarea } from "../../../../components/ui/textarea";
import { ValueInfo } from "../../../../components/ui/value-info";
import { formatDateInIndia, formatDateTimeInIndia } from "../../../../lib/date";
import { getStatusChipClass, getStatusLabel } from "../../../../lib/status-theme";
import { cn } from "../../../../lib/utils";

type MaintenanceRequest = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  owner_comments: Array<{
    id: string;
    comment: string;
    created_at: string;
  }>;
};

type MonthlyRequests = {
  requests: MaintenanceRequest[];
  maintenanceLimit: number;
  requestsRaised: number;
  requestsRemaining: number;
};

type RequestAction =
  | { type: "create" }
  | { type: "edit" | "delete"; request: MaintenanceRequest };

const endpoint = "/api/tenant/maintenance";

function statusLabel(status: string) {
  const label = getStatusLabel(status);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function RequestDialog({
  action,
  onClose,
  onRefresh,
}: {
  action: RequestAction;
  onClose: () => void;
  onRefresh: (expandId?: string) => void;
}) {
  const creating = action.type === "create";
  const deleting = action.type === "delete";
  const target = creating ? null : action.request;
  const [title, setTitle] = useState(target?.title ?? "");
  const [description, setDescription] = useState(target?.description ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const titleTooShort = title.trim().length < 2;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (!deleting && titleTooShort)) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(
        target ? `${endpoint}/${target.id}` : endpoint,
        deleting
          ? { method: "DELETE" }
          : {
              method: creating ? "POST" : "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ title: title.trim(), description: description.trim() }),
            },
      );
      const result = await res.json();
      if (!res.ok) {
        const message = result.error ?? "Could not save the request. Please try again.";
        if (res.status === 403 || res.status === 404) {
          // The owner may have changed the status, or another tab used the remaining quota.
          toast.error(message);
          onRefresh();
        } else {
          setError(message);
        }
        return;
      }

      toast.success(deleting ? "Request deleted." : creating ? "Request submitted." : "Request updated.");
      onRefresh(deleting ? undefined : target?.id ?? result.maintenanceRequestId);
    } catch {
      setError("Could not connect. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {deleting ? "Delete request?" : creating ? "New maintenance request" : "Edit request"}
          </DialogTitle>
          <DialogDescription className="[overflow-wrap:anywhere]">
            {deleting
              ? `“${target?.title}” and its comments will be removed. This cannot be undone.`
              : creating
                ? "Describe the issue so your property manager can help."
                : "You can change the details while this request is open."}
          </DialogDescription>
        </DialogHeader>
        <form className="grid min-w-0 gap-4" onSubmit={submit}>
          {!deleting && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="req-title">Issue title</Label>
                <Input
                  id="req-title"
                  placeholder="e.g. Leaking tap in the bathroom"
                  required
                  minLength={2}
                  maxLength={200}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  disabled={busy}
                  aria-describedby="req-title-hint"
                />
                <p id="req-title-hint" className="text-xs text-muted-foreground">
                  {title && titleTooShort ? "Enter at least 2 characters." : `${title.length}/200 characters`}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="req-desc">
                  Description <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="req-desc"
                  placeholder="Where is the problem and when did it start?"
                  rows={4}
                  maxLength={1000}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  disabled={busy}
                  aria-describedby="req-desc-hint"
                />
                <p id="req-desc-hint" className="text-xs text-muted-foreground">
                  {description.length}/1000 characters
                </p>
              </div>
            </>
          )}
          {error && <AlertBanner variant="error" className="mb-0">{error}</AlertBanner>}
          <DialogFooter className="dialog-actions">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={deleting ? "destructive" : "default"}
              disabled={busy || (!deleting && titleTooShort)}
            >
              {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
              {deleting ? "Delete request" : creating ? "Submit request" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function TenantMaintenancePage() {
  const router = useRouter();
  const [data, setData] = useState<MonthlyRequests | null>(null);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [action, setAction] = useState<RequestAction | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function loadRequests() {
      try {
        const res = await fetch(endpoint, { cache: "no-store", signal });
        const result = await res.json();
        if (signal.aborted) return;
        if (!res.ok || !Array.isArray(result.requests)) {
          setLoadError(result.error ?? "Could not load maintenance requests.");
          return;
        }
        setData(result);
      } catch {
        if (!signal.aborted) setLoadError("Could not load maintenance requests. Check your connection.");
      }
    }
    void loadRequests();
    return () => controller.abort();
  }, [revision]);

  function reload() {
    setData(null);
    setLoadError("");
    setFilter("all");
    setRevision((value) => value + 1);
  }

  if (loadError) {
    return (
      <div>
        <AlertBanner variant="error">{loadError}</AlertBanner>
        <Button variant="outline" onClick={reload}>
          <RefreshCw aria-hidden="true" /> Try again
        </Button>
      </div>
    );
  }
  if (!data) return <PortalLoading layout="list" />;

  const { requests, requestsRaised, maintenanceLimit, requestsRemaining } = data;
  const statuses = Array.from(new Set(requests.map((request) => request.status)));
  const visible = requests.filter((request) => filter === "all" || request.status === filter);

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <div className="flex-1 basis-48 space-y-2 sm:max-w-sm">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <CalendarDays className="size-4 text-primary" aria-hidden="true" />
              This month
            </h2>
            <ValueInfo
              label="Monthly maintenance limit"
              detail="Only requests raised this month are shown. The limit resets at the start of each month."
              className="text-xs text-muted-foreground"
            >
              {requestsRaised} of {maintenanceLimit} used
            </ValueInfo>
          </div>
          <div className="progress-line" aria-hidden="true">
            <span style={{ transform: `scaleX(${Math.min(1, requestsRaised / Math.max(1, maintenanceLimit))})` }} />
          </div>
          <p className={cn("text-xs", requestsRemaining ? "text-muted-foreground" : "text-warning")}>
            {requestsRemaining
              ? `${requestsRemaining} request${requestsRemaining === 1 ? "" : "s"} left this month`
              : "Monthly limit reached. Your allowance resets next month."}
          </p>
        </div>
        <Button
          className="w-full sm:w-auto"
          disabled={requestsRemaining <= 0}
          onClick={() => setAction({ type: "create" })}
        >
          <Plus aria-hidden="true" /> New request
        </Button>
      </Card>

      <section className="space-y-2" aria-labelledby="requests-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold" id="requests-heading">Room requests</h2>
          <div className="flex items-center gap-2">
            {statuses.length > 1 && (
              <select
                className="h-9 rounded-lg border border-input bg-card px-2 text-sm"
                aria-label="Filter by request status"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="all">All statuses</option>
                {statuses.map((status) => (
                  <option key={status} value={status}>{statusLabel(status)}</option>
                ))}
              </select>
            )}
            <Button variant="outline" size="icon" aria-label="Refresh requests" onClick={reload}>
              <RefreshCw aria-hidden="true" />
            </Button>
          </div>
        </div>

        {requests.length === 0 && (
          <div className="rounded-2xl border border-dashed bg-card px-4 py-12 text-center">
            <Wrench className="mx-auto mb-3 size-6 text-primary" aria-hidden="true" />
            <p className="text-sm font-semibold">No requests this month</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Use “New request” to report a problem in your room.
            </p>
          </div>
        )}

        <AnimatePresence>
          {visible.map((request, index) => {
            const expanded = expandedId === request.id;
            const comments = request.owner_comments;
            return (
              <ListCard
                key={request.id}
                index={index}
                className={cn("overflow-hidden", expanded && "border-primary/40")}
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(expanded ? null : request.id)}
                  className="request-summary w-full text-left hover:bg-muted/40 focus-visible:-outline-offset-2"
                >
                  <div className="flex items-center gap-3 p-4">
                    <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10">
                      <Wrench className="size-4 text-primary" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-snug">{request.title}</p>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <time dateTime={request.created_at}>{formatDateInIndia(request.created_at)}</time>
                        {comments.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="size-3" aria-hidden="true" />
                            {comments.length} {comments.length === 1 ? "comment" : "comments"}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-2">
                      <Badge className={getStatusChipClass(request.status)}>
                        {statusLabel(request.status)}
                      </Badge>
                      <ChevronDown
                        aria-hidden="true"
                        className={cn("size-4 text-muted-foreground transition-transform", expanded && "rotate-180")}
                      />
                    </div>
                  </div>
                </button>

                <Expansion open={expanded}>
                  <div className="space-y-4 border-t bg-muted/20 p-4 text-sm">
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {request.description || "No description provided."}
                    </p>
                    {comments.length > 0 && (
                      <div>
                        <h3 className="mb-2 text-xs font-semibold text-muted-foreground">Owner comments</h3>
                        <ol className="space-y-3 border-l-2 border-primary/25 pl-3">
                          {comments.map((comment) => (
                            <li key={comment.id}>
                              <p className="whitespace-pre-wrap leading-relaxed">{comment.comment}</p>
                              <time dateTime={comment.created_at} className="text-xs text-muted-foreground">
                                {formatDateTimeInIndia(comment.created_at)}
                              </time>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                      <span className="text-xs text-muted-foreground">
                        Updated {formatDateTimeInIndia(request.updated_at)}
                      </span>
                      {request.status === "open" ? (
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => setAction({ type: "edit", request })}>
                            <Pencil aria-hidden="true" /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setAction({ type: "delete", request })}
                          >
                            <Trash2 aria-hidden="true" /> Delete
                          </Button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <LockKeyhole className="size-3.5" aria-hidden="true" />
                          Only open requests can be edited or deleted.
                        </span>
                      )}
                    </div>
                  </div>
                </Expansion>
              </ListCard>
            );
          })}
        </AnimatePresence>
      </section>

      {action && (
        <RequestDialog
          action={action}
          onClose={() => setAction(null)}
          onRefresh={(id) => {
            setAction(null);
            setExpandedId(id ?? null);
            reload();
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
