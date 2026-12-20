"use client";

import Link from "next/link";
import { useRef, useEffect } from "react";
import { ArrowLeft, ArrowUpRight, ChevronRight, Lightbulb, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "../../components/ui/dialog";
import type { AccountRole } from "../../lib/auth";
import type { HelpGuide, HelpTopic } from "./guides";
import type { Role } from "./catalog";

function Instructions({ text }: { text: string }) {
  return text.split("**").map((part, i) =>
    i % 2 ? <strong className="font-semibold text-foreground" key={i}>{part}</strong> : part,
  );
}

async function copyGuide() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    toast.success("Guide link copied");
  } catch {
    toast.error("Copy the link from your browser’s address bar to share this guide.");
  }
}

function GuideSteps({ guide, role, accountRole }: { guide: HelpGuide; role: Role; accountRole?: AccountRole }) {
  const guestPage = ["/forgot-password", "/register", "/join", "/login"].includes(guide.action.href);
  const signOutFirst = accountRole && (guestPage || accountRole !== role);
  return (
    <>
      <ol className="grid gap-4 text-[15px] leading-relaxed text-foreground/80">
        {guide.steps.map((step, i) => (
          <li key={step} className="flex gap-3">
            <span aria-hidden="true" className="mt-px grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
              {i + 1}
            </span>
            <span><Instructions text={step} /></span>
          </li>
        ))}
      </ol>
      {guide.tip && (
        <p className="flex gap-2.5 rounded-xl bg-muted px-4 py-3.5 text-sm leading-relaxed text-muted-foreground">
          <Lightbulb className="mt-0.5 size-[18px] shrink-0 text-primary" aria-hidden="true" />
          <span><Instructions text={guide.tip} /></span>
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {signOutFirst ? (
          <p className="min-w-48 flex-1 text-sm text-muted-foreground">
            {guestPage ? "You’re already signed in." : `This guide is for ${role}s.`} Before following these steps, open your account menu and choose <strong>Logout</strong>.
          </p>
        ) : (
          <Button asChild>
            <Link href={guide.action.href} target="_blank" rel="noopener" prefetch={false}>
              {guide.action.label} <ArrowUpRight aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </Link>
          </Button>
        )}
        <Button variant="ghost" onClick={copyGuide}>
          <Link2 aria-hidden="true" /> Copy link
        </Button>
        {!accountRole && !guestPage && (
          <p className="w-full text-sm text-muted-foreground">After signing in, use the sidebar or the mobile <strong>Menu</strong> to find this page.</p>
        )}
      </div>
    </>
  );
}

type Props = {
  role: Role;
  accountRole?: AccountRole;
  topic: HelpTopic;
  guide?: HelpGuide;
  nextGuide?: HelpGuide;
  onSelect: (guide?: HelpGuide) => void;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
};

export function GuideDialog({ role, accountRole, topic, guide, nextGuide, onSelect, onClose, onCloseAutoFocus }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest('[role="dialog"]')?.scrollTo(0, 0);
  }, [guide]);

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-xl gap-5 sm:p-7" onCloseAutoFocus={onCloseAutoFocus}>
        <div className="space-y-3 pr-6">
          {guide ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <button className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline" onClick={() => onSelect()}>
                <ArrowLeft aria-hidden="true" className="size-4" /> {topic.title}
              </button>
              {guide.paidPlan && <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">Paid plan</span>}
            </div>
          ) : (
            <p className="text-sm font-medium text-primary">{role === "owner" ? "Owner guides" : "Tenant guides"}</p>
          )}
          <DialogTitle asChild className="text-2xl tracking-[-.035em]">
            <h2 tabIndex={-1} ref={heading} className="focus:outline-none">{guide?.title ?? topic.title}</h2>
          </DialogTitle>
        </div>
        {guide ? <GuideSteps guide={guide} role={role} accountRole={accountRole} /> : (
          <ul className="divide-y border-t">
            {topic.guides.map(item => (
              <li key={item.id}>
                <button
                  className="flex w-full items-center justify-between gap-3 py-4 text-left text-[15px] font-medium hover:text-primary"
                  onClick={() => onSelect(item)}
                >
                  {item.title}
                  <ChevronRight className="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {nextGuide && (
          <button
            className="flex items-center justify-between gap-3 border-t pt-4 text-left text-sm font-medium text-primary hover:underline"
            onClick={() => onSelect(nextGuide)}
          >
            Next: {nextGuide.title} <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
          </button>
        )}
      </DialogContent>
    </Dialog>
  );
}
