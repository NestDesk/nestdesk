"use client";

import { useEffect, useState } from "react";

// Use the same deployment that issued the property token, including previews.
export function useBrowserOrigin() {
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  return origin;
}
