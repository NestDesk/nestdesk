"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowUpRight,
  Building2,
  CreditCard,
  Headset,
  Loader2,
  Receipt,
  Search,
  UserRound,
  Users,
} from "lucide-react";
import type { CustomerSearchHit } from "../../lib/admin/customers";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { AdminInfo } from "./AdminInfo";

const icons = {
  Owner: Users,
  Tenant: UserRound,
  Property: Building2,
  Order: CreditCard,
  "Rent receipt": Receipt,
  Case: Headset,
};

type SearchResults = { hits: CustomerSearchHit[]; unavailable: string[] };

export function AdminSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [data, setData] = useState<SearchResults | null>(null);
  const [error, setError] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const buttons = useRef<Array<HTMLAnchorElement | null>>([]);
  const ready = query.trim().length >= 2;
  const hits = data?.hits ?? [];

  function updateQuery(value: string) {
    setQuery(value);
    setActive(0);
    setError("");
    setData(null);
  }

  function changeOpen(value: boolean) {
    setOpen(value);
    if (!value) updateQuery("");
  }

  useEffect(() => {
    function shortcut(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => {
    if (!ready || !open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/admin/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ search: query }),
          signal: controller.signal,
        });
        const result = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok) setError(result.error || "Search is unavailable.");
        else setData(result);
      } catch {
        if (!controller.signal.aborted) setError("Search is unavailable. Please try again.");
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, ready, query]);

  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (!hits.length || event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      buttons.current[active]?.click();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = (active + (event.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length;
      setActive(next);
      buttons.current[next]?.scrollIntoView({ block: "nearest" });
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <button
        type="button"
        aria-label="Search admin records"
        aria-keyshortcuts="Control+k Meta+k"
        className="flex h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-border bg-muted/30 px-2 text-sm text-muted-foreground hover:bg-muted md:w-[min(32vw,28rem)] md:justify-start md:px-3"
        onClick={() => changeOpen(true)}
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="hidden truncate md:block">Search records…</span>
        <kbd className="ml-auto hidden shrink-0 rounded border bg-card px-1.5 py-0.5 text-xs lg:block">
          Ctrl K
        </kbd>
      </button>
      <DialogContent
        className="max-w-xl"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          input.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Search records</DialogTitle>
          <DialogDescription>
            Look up a name, phone, email, property code, receipt, order, case or full ID.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <Input
            ref={input}
            type="search"
            autoComplete="off"
            aria-label="Search records"
            placeholder="Enter at least two characters"
            value={query}
            maxLength={254}
            onChange={(event) => updateQuery(event.target.value)}
            onKeyDown={navigate}
            aria-controls="admin-results"
            aria-expanded={ready}
            role="combobox"
            aria-autocomplete="list"
            aria-activedescendant={hits[active] ? "admin-hit-" + active : undefined}
          />
          <AdminInfo
            label="Search coverage"
            text="Top matches in the areas your role can access. Use a full record ID for an exact match. Use arrows to choose a result and Enter to open it."
          />
        </div>
        <div role="status" className="text-xs text-muted-foreground">
          {error ||
            (ready && !data ? (
              <span className="flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" /> Searching…
              </span>
            ) : data ? (
              hits.length ? (
                hits.length + " matches shown"
              ) : (
                "No matches in available records."
              )
            ) : (
              "Use Ctrl K or ⌘ K to open search from anywhere."
            ))}
          {!!data?.unavailable.length && (
            <p className="mt-1 text-warning">Unavailable: {data.unavailable.join(", ")}.</p>
          )}
        </div>
        <div
          id="admin-results"
          role="listbox"
          aria-label="Search results"
          className="max-h-[48dvh] overflow-y-auto empty:hidden"
        >
          {hits.map((hit, i) => {
            const Icon = icons[hit.kind];
            return (
              <Link
                key={hit.href}
                href={hit.href}
                prefetch={false}
                role="option"
                aria-selected={active === i}
                id={"admin-hit-" + i}
                ref={(link) => {
                  buttons.current[i] = link;
                }}
                onClick={() => changeOpen(false)}
                onPointerMove={() => setActive(i)}
                onFocus={() => setActive(i)}
                className="flex items-center gap-3 rounded-xl p-3 aria-selected:bg-accent"
              >
                <Icon aria-hidden className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{hit.name}</span>
                  <span className="block break-words text-xs text-muted-foreground">{hit.detail}</span>
                </span>
                <span className="text-xs text-muted-foreground">{hit.kind}</span>
                <ArrowUpRight className="size-4 shrink-0" aria-hidden />
              </Link>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
