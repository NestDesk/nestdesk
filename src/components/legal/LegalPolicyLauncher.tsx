"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { LegalPolicyKey } from "./legal-policy-content";

const LegalPolicyDialog = dynamic(() => import("./LegalPolicyDialog").then((mod) => mod.LegalPolicyDialog));

const POLICIES: Array<{ value: LegalPolicyKey; label: string }> = [
  { value: "privacy", label: "Privacy Policy" },
  { value: "terms", label: "Terms of Service" },
  { value: "cookies", label: "Cookie Policy" },
  { value: "refund", label: "Refund Policy" },
];

export function LegalPolicyLauncher() {
  const [open, setOpen] = useState(false);
  const [activePolicy, setActivePolicy] = useState<LegalPolicyKey>("privacy");

  return (
    <>
      {open && <LegalPolicyDialog
        open={open}
        onOpenChange={setOpen}
        defaultPolicy={activePolicy}
      />}
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-1">
        {POLICIES.map((item) => (
          <li key={item.value}>
            <a
              href={`/${item.value}`}
              className="hover:text-primary hover:underline"
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                setActivePolicy(item.value);
                setOpen(true);
              }}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
