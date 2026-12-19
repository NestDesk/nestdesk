"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type MouseEvent, type ReactNode } from "react";
import { BrandMark } from "./BrandMark";

interface BrandHomeLinkProps {
  children?: ReactNode;
  className?: string;
  markClassName?: string;
  onNavigate?: () => void;
}

export function BrandHomeLink({ children, className, markClassName, onNavigate }: BrandHomeLinkProps) {
  const router = useRouter();
  const isAnimating = useRef(false);

  async function goHome(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    event.preventDefault();
    if (isAnimating.current) return;

    const link = event.currentTarget;
    const ink = link.querySelector("[data-brand-ink]");
    const trace = link.querySelector("[data-brand-trace]");
    if (ink?.animate && trace && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      isAnimating.current = true;
      const duration = 440;
      trace.querySelectorAll("path").forEach((stroke, index) => {
        // Follow the pen direction: up the first bar, down the diagonal, then up the last bar.
        const hidden = index === 1 ? "inset(0 0 100% 0)" : "inset(100% 0 0 0)";
        const start = 0.04 + index * 0.2;
        stroke.animate(
          [
            { clipPath: hidden },
            { clipPath: hidden, offset: start, easing: "cubic-bezier(.3, .05, .7, .95)" },
            { clipPath: "inset(0)", offset: start + 0.24 },
            { clipPath: "inset(0)" },
          ],
          { duration },
        );
      });
      trace.animate(
        [
          { opacity: 1 },
          { opacity: 1, offset: 0.72, easing: "ease-in-out" },
          { opacity: 0 },
        ],
        { duration },
      );
      const animation = ink.animate(
        [
          { opacity: 1, easing: "ease-out" },
          { opacity: 0.18, offset: 0.16 },
          { opacity: 0.18, offset: 0.72, easing: "ease-in-out" },
          { opacity: 1 },
        ],
        { duration },
      );
      await animation.finished.catch(() => undefined);
      isAnimating.current = false;
    }

    if (!link.isConnected) return;

    onNavigate?.();
    if (window.location.pathname === link.pathname) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    if (window.location.href !== link.href) {
      router.push("/");
    }
  }

  return (
    <Link href="/" prefetch={false} aria-label="NestDesk home" className={className} onClick={goHome}>
      <BrandMark className={markClassName} trace />
      {children}
    </Link>
  );
}
