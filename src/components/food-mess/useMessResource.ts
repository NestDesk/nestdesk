"use client";

import { useEffect, useState } from "react";

// A date/property change must never show a previous property's figures.
export function useMessResource<T>(url: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ url: string; attempt: number; data?: T; planRequired?: boolean }>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetch(url, { cache: "no-store", signal })
      .then(async (response) => {
        const body = await response.json();
        if (signal.aborted) return;
        if (response.ok) setResult({ url, attempt, data: body });
        else setResult({ url, attempt, planRequired: response.status === 403 && body?.code === "PLAN_REQUIRED" });
      })
      .catch(() => { if (!signal.aborted) setResult({ url, attempt }); });
    return () => controller.abort();
  }, [url, attempt]);
  const current = result?.url === url && result.attempt === attempt ? result : undefined;
  return {
    data: current?.data,
    planRequired: current?.planRequired,
    failed: !!current && !current.data,
    reload: () => setAttempt((n) => n + 1),
  };
}
