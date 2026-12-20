"use client";

import { useEffect, useState, type ReactNode } from "react";
import { RefreshCw, RotateCcw, type LucideIcon } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { PortalLoading } from "../../../components/ui/portal-loading";

export function TenantResource<T>({ resource, label, loading, children }: {
  resource: "notices" | "support-staff" | "terms" | "payments" | "food-mess";
  label: string;
  loading?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const response = await fetch(`/api/tenant/${resource}`, { cache: "no-store", signal });
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!result) throw new Error();
        if (!signal.aborted) setData(result);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [resource, attempt]);

  if (failed) return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
      <p role="alert" className="text-sm">Could not load {label}.</p>
      <Button variant="outline" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>
        <RefreshCw /> Try again
      </Button>
    </Card>
  );
  if (!data) return loading ?? <PortalLoading layout={resource === "notices" ? "notices" : resource === "terms" ? "form" : "list"} />;
  return children(data);
}

export function DirectorySummary({ noun, total, visible, reset, children }: {
  noun: string;
  total: number;
  visible: number;
  reset?: () => void;
  children?: ReactNode;
}) {
  return (
    <header className="flex min-h-9 flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-3">
        <p role="status" className="text-[15px] font-semibold">
          {reset && `${visible} of `}{total} {noun}{total === 1 ? "" : "s"}
        </p>
        {reset && (
          <Button type="button" size="sm" variant="ghost" className="text-primary" onClick={reset}>
            <RotateCcw /> Reset
          </Button>
        )}
      </div>
      {children}
    </header>
  );
}

export function EmptyDirectory({ icon: Icon, title, children }: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid justify-items-center gap-2 rounded-2xl border border-dashed bg-card px-4 py-12 text-center text-sm">
      <Icon className="mb-1 size-6 text-primary" />
      <h2 className="font-semibold">{title}</h2>
      <p className="text-muted-foreground">{children}</p>
    </section>
  );
}
