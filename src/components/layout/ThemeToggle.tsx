"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const hint = useId();
  const [mounted, setMounted] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  useEffect(() => {
    setMounted(true);
    return () => window.clearTimeout(timer.current);
  }, []);

  function followSystem() {
    setTheme("system");
    toast.success("Using system theme");
  }

  const dark = mounted && resolvedTheme === "dark";
  const label = mounted ? `Switch to ${dark ? "light" : "dark"} theme` : "Toggle theme";
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-describedby={hint}
      title={label + " · Hold or Shift-click for system theme"}
      className="theme-toggle relative rounded-full text-muted-foreground"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        window.clearTimeout(timer.current);
        held.current = false;
        timer.current = window.setTimeout(() => {
          held.current = true;
          followSystem();
        }, 600);
      }}
      onPointerLeave={() => window.clearTimeout(timer.current)}
      onPointerCancel={() => window.clearTimeout(timer.current)}
      onPointerUp={() => window.clearTimeout(timer.current)}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        if (held.current && event.detail !== 0) return;
        if (event.shiftKey) followSystem();
        else setTheme(resolvedTheme === "dark" ? "light" : "dark");
      }}
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
      <span id={hint} className="sr-only">
        Hold or Shift-click to follow the system theme
      </span>
    </Button>
  );
}
