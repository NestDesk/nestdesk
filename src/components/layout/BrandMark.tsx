import { cn } from "../../lib/utils";

const strokes = [
  { path: "M.8 29 9.1 3h6.6L7.4 29z", fill: "currentColor" },
  { path: "M9.1 3h6.6l11.2 26h-6.6z", fill: "currentColor" },
  { path: "M20.3 29 28.6 3h6.6l-8.3 26z", fill: "var(--logo-accent)" },
];

export function BrandMark({ className, trace = false }: { className?: string; trace?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 36 32"
      className={cn("size-8 shrink-0 text-foreground", className)}
    >
      <g data-brand-ink>
        {strokes.map(({ path, fill }) => <path key={path} d={path} fill={fill} />)}
      </g>
      {trace && (
        <g data-brand-trace fill="var(--logo-accent)" opacity={0}>
          {strokes.map(({ path }) => <path key={path} d={path} />)}
        </g>
      )}
    </svg>
  );
}
