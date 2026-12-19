"use client";

import { Card } from "./card";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { animate, AnimatePresence, motion, useReducedMotion } from "motion/react";

export const timing = {
  fast: 0.12,
  standard: 0.18,
  page: 0.24,
  stagger: 0.024,
  ease: [0.2, 0.75, 0.22, 1] as const,
  spring: { type: "spring", stiffness: 510, damping: 39, mass: 0.8 } as const,
};

export function Indicator({ id, className }: { id: string; className: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      aria-hidden="true"
      layoutId={id}
      transition={reduce ? { duration: 0 } : timing.spring}
      className={className}
    />
  );
}

// Render the exact formatted value on the server and for assistive technology.
export function Metric({ value }: { value: string | number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const previous = useRef(value);
  useEffect(() => {
    const node = ref.current;
    const before = String(previous.current);
    const after = String(value);
    previous.current = value;
    if (!node || reduce || before === after) return;
    const parse = (text: string) => Number(text.replace(/^Rs\. |^₹/, "").replaceAll(",", ""));
    const from = parse(before);
    const to = parse(after);
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to)) return;
    const format = new Intl.NumberFormat("en-IN");
    const controls = animate(from, to, {
      duration: timing.page,
      ease: timing.ease,
      onUpdate: (n) => {
        node.textContent = after.replace(/-?[\d,]+$/, format.format(Math.round(n)));
      },
      onComplete: () => {
        node.textContent = after;
      },
    });
    return () => {
      controls.stop();
      node.textContent = after;
    };
  }, [value, reduce]);
  return (
    <span className="tabular-nums">
      <span className="sr-only">{value}</span>
      <span ref={ref} aria-hidden="true">
        {value}
      </span>
    </span>
  );
}

export { AnimatePresence };

const AnimatedCard = motion.create(Card);

export function ListCard({
  index,
  ...props
}: Pick<ComponentProps<typeof Card>, "className" | "children" | "id"> & { index: number }) {
  const reduce = useReducedMotion();
  // Avoid measuring or promoting an unbounded number of rows in infinite lists.
  if (reduce || index >= 24) return <Card {...props} />;
  return (
    <AnimatedCard
      layout="position"
      initial={{ opacity: 0, y: 5 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: {
          delay: Math.min(index, 4) * timing.stagger,
          duration: timing.standard,
          ease: timing.ease,
        },
      }}
      exit={{ opacity: 0, transition: { duration: timing.fast } }}
      transition={{ layout: timing.spring }}
      {...props}
    />
  );
}

export function Expansion({ open, children }: { open: boolean; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: reduce ? 0 : timing.standard, ease: timing.ease }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
