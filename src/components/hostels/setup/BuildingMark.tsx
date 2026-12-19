/** A small architectural mark. The editable list, not this icon, gives the floor count. */
export function BuildingMark({ floors }: { floors: number }) {
  const levels = Math.max(1, Math.min(4, floors));
  return (
    <svg className="building-mark" aria-hidden="true" viewBox={`0 ${(4 - levels) * 5} 72 76`} fill="none" stroke="currentColor"
      strokeLinejoin="round" strokeLinecap="round" strokeWidth="1.6">
      <path d="M3 56 36 40 69 56 36 73Z" fill="hsl(var(--accent))" stroke="none" />
      {Array.from({ length: levels }, (_, index) => (
        <g key={index} transform={`translate(0 ${(3 - index) * 10})`}>
          <g className="building-level">
            <path d="M10 15 36 3 62 15V26L36 39 10 26Z" fill="hsl(var(--card))" />
            <path d="M10 15 36 28 62 15V26L36 39 10 26Z" fill="hsl(var(--accent))" />
            <path d="M36 28 62 15V26L36 39Z" fill="currentColor" fillOpacity=".12" />
            <path d="M16 21v3m7 0v3m7 1v3m12 0v-3m7-1v-3m7 0v-3" />
          </g>
        </g>
      ))}
    </svg>
  );
}
