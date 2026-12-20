"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight, BookOpen, Building2, ChevronRight, CirclePlay, Headset, IdCard,
  Mail, Megaphone, ReceiptIndianRupee, Rocket, Search, SearchX, Settings,
  UserRound, UsersRound, Utensils, Wallet, Wrench, X, type LucideIcon,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../../components/ui/accordion";
import { Button } from "../../components/ui/button";
import { useReturnFocus } from "../../components/ui/dialog";
import type { AccountRole } from "../../lib/auth";
import { catalog, searchGuides, type Role } from "./catalog";
import { GuideDialog } from "./GuideDialog";
import styles from "./help.module.css";

const topicIcons: Record<string, [LucideIcon, string]> = {
  "getting-started": [Rocket, styles.mint],
  "properties-rooms": [Building2, styles.blue],
  "managing-tenants": [UsersRound, styles.purple],
  "rent-payments": [Wallet, styles.orange],
  "maintenance-notices": [Wrench, styles.rose],
  "food-mess": [Utensils, styles.mint],
  "account-billing": [Settings, styles.cyan],
  "tenant-start": [Rocket, styles.mint],
  "tenant-profile": [IdCard, styles.blue],
  "tenant-rent": [ReceiptIndianRupee, styles.purple],
  "tenant-maintenance": [Wrench, styles.orange],
  "tenant-notices": [Megaphone, styles.rose],
  "tenant-support": [Headset, styles.cyan],
};

function TopicIcon({ id }: { id: string }) {
  const [Icon, color] = topicIcons[id];
  return (
    <span className={`${styles.icon} ${color}`}>
      <Icon aria-hidden="true" strokeWidth={1.8} />
    </span>
  );
}

function RoleSwitch({ role }: { role: Role }) {
  return (
    <div className={styles.switch} role="group" aria-label="Show guides for">
      {(["owner", "tenant"] as const).map(option => {
        const Icon = option === "owner" ? Building2 : UserRound;
        return (
          <button
            key={option}
            aria-pressed={role === option}
            onClick={() => window.history.replaceState(null, "", `/help?role=${option}`)}
          >
            <Icon className="size-[17px]" aria-hidden="true" />
            {option === "owner" ? "For owners" : "For tenants"}
          </button>
        );
      })}
    </div>
  );
}

export function HelpCenter({ accountRole }: { accountRole?: AccountRole }) {
  const params = useSearchParams();
  const requestedRole = params.get("role");
  const defaultRole = accountRole === "tenant" ? "tenant" : "owner";
  const role = requestedRole === "owner" || requestedRole === "tenant" ? requestedRole : defaultRole;
  const { topics, shortcuts, questions } = catalog[role];
  const guideId = params.get("guide");
  const topic = topics.find(t => t.id === params.get("topic") || t.guides.some(g => g.id === guideId));
  const guide = topic?.guides.find(g => g.id === guideId);
  const nextGuide = guide?.nextGuide
    ? topics.flatMap(t => t.guides).find(g => g.id === guide.nextGuide)
    : undefined;
  const input = useRef<HTMLInputElement>(null);
  const focus = useReturnFocus();
  const [query, setQuery] = useState("");
  const searching = !!query.trim();
  const results = searching ? searchGuides(query, role) : [];

  // Keep a topic and its guides in a single history entry so Back dismisses
  // the reader, but a pasted guide URL always closes to the Help Center.
  function openReader(view: "topic" | "guide", id: string, audience: Role = role) {
    const url = `/help?role=${audience}&${view}=${id}`;
    if (topic) {
      window.history.replaceState({ helpReader: window.history.state?.helpReader }, "", url);
    } else {
      focus.onOpenAutoFocus();
      window.history.pushState({ helpReader: true }, "", url);
    }
  }

  function closeReader() {
    if (window.history.state?.helpReader) window.history.back();
    else window.history.replaceState(null, "", `/help?role=${role}`);
  }

  function clearSearch() {
    setQuery("");
    input.current?.focus();
  }

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (document.activeElement === input.current || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      input.current?.focus();
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  return (
    <main className="public-help min-h-dvh pb-16">
      <section className={styles.hero} aria-labelledby="help-title">
        <div className={styles.scene}>
          <div className={styles.intro}>
            <p className={styles.eyebrow}><BookOpen className="size-[18px]" aria-hidden="true" /> Help Center</p>
            <h1 id="help-title">How can we help you?</h1>
            <form
              className={styles.search}
              role="search"
              onSubmit={event => {
                event.preventDefault();
                const first = results[0];
                if (first) openReader("guide", first.guide.id, first.role);
              }}
            >
              <Search className="size-[22px] shrink-0" aria-hidden="true" />
              <input
                ref={input}
                type="search"
                aria-label="Search all help guides"
                placeholder="Search guides and questions…"
                value={query}
                onChange={event => setQuery(event.target.value)}
                onKeyDown={event => { if (event.key === "Escape") clearSearch(); }}
              />
              {query ? (
                <button type="button" aria-label="Clear search" onClick={clearSearch} className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-muted">
                  <X className="size-5" />
                </button>
              ) : <kbd aria-hidden="true">/</kbd>}
            </form>
            <div className={styles.popular}>
              <span>Popular:</span>
              {shortcuts.map(([label, id]) => (
                <button key={id} onClick={() => openReader("guide", id)}>{label}</button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className={styles.container}>
        <section aria-labelledby="browse-title">
          <div className={styles.toolbar}>
            <h2 id="browse-title" aria-live="polite">
              {searching ? `${results.length} matching guide${results.length === 1 ? "" : "s"}` : "Browse by topic"}
            </h2>
            {searching ? (
              <Button variant="ghost" className="text-primary" onClick={clearSearch}>All topics <X /></Button>
            ) : <RoleSwitch role={role} />}
          </div>
          {!searching ? (
            <div key={role} className={styles.grid}>
              {topics.map(item => (
                <button key={item.id} className={styles.topic} onClick={() => openReader("topic", item.id)} aria-haspopup="dialog">
                  <TopicIcon id={item.id} />
                  <ArrowRight aria-hidden="true" className={styles.arrow} />
                  <span className={styles.title}>{item.title}</span>
                  <span className={styles.summary}>{item.summary}</span>
                </button>
              ))}
            </div>
          ) : results.length ? (
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {results.map(result => (
                <li key={result.guide.id}>
                  <button
                    className="flex w-full items-center gap-4 px-4 py-4 text-left hover:bg-muted focus-visible:outline-offset-[-3px] sm:px-6"
                    onClick={() => openReader("guide", result.guide.id, result.role)}
                  >
                    <TopicIcon id={result.topic.id} />
                    <span className="flex-1">
                      <span className="block font-medium">{result.guide.title}</span>
                      <span className="text-sm text-muted-foreground">{result.role === "owner" ? "Owners" : "Tenants"} · {result.topic.title}</span>
                    </span>
                    <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border bg-card px-5 py-10 text-center">
              <SearchX className="mx-auto mb-3 size-7 text-primary" aria-hidden="true" />
              <p className="font-medium">Try a shorter search</p>
              <p className="mt-1 text-sm text-muted-foreground">Search both owner and tenant guides with words like “invite”, “receipt” or “repair”.</p>
            </div>
          )}
        </section>

        <div className={styles.footer}>
          {!searching && (
            <section aria-labelledby="questions-title">
              <h2 id="questions-title">Frequently asked questions</h2>
              <Accordion type="single" collapsible key={role} className="mt-3">
                {questions.map(item => (
                  <AccordionItem key={item.guide} value={item.guide}>
                    <AccordionTrigger>{item.question}</AccordionTrigger>
                    <AccordionContent className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
                      <p>{item.answer}</p>
                      <button className="inline-flex items-center gap-2 font-medium text-primary hover:underline" onClick={() => openReader("guide", item.guide)}>
                        View step-by-step guide <ArrowRight className="size-4" />
                      </button>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          )}
          <aside className={styles.support}>
            <p className="text-xl font-semibold tracking-tight">Still need help?</p>
            <p className="my-3 text-[15px] leading-relaxed text-muted-foreground">
              {role === "tenant" ? "For rent or room issues, contact your property owner. For help with NestDesk, email our team." : "Tell us what you were trying to do and where you got stuck."}
            </p>
            <a href="mailto:support@nestdesk.in"><Mail /> support@nestdesk.in</a>
            {role === "owner" && <a href="/#video"><CirclePlay /> Watch the walkthrough</a>}
          </aside>
        </div>
      </div>
      {topic && (
        <GuideDialog
          role={role}
          accountRole={accountRole}
          topic={topic}
          guide={guide}
          nextGuide={nextGuide}
          onSelect={item => item ? openReader("guide", item.id) : openReader("topic", topic.id)}
          onClose={closeReader}
          onCloseAutoFocus={focus.onCloseAutoFocus}
        />
      )}
    </main>
  );
}
