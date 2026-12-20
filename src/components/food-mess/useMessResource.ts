"use client";

import { useEffect, useState } from "react";

// A date/property change must never show a previous property's figures.
export function useMessResource<T>(url: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ url: string; attempt: number; data?: T }>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetch(url, { cache: "no-store", signal })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data: T) => { if (!signal.aborted) setResult({ url, attempt, data }); })
      .catch(() => { if (!signal.aborted) setResult({ url, attempt }); });
    return () => controller.abort();
  }, [url, attempt]);
  const current = result?.url === url && result.attempt === attempt ? result : undefined;
  return {
    data: current?.data,
    failed: !!current && !current.data,
    reload: () => setAttempt((n) => n + 1),
  };
}
