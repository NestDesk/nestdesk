import type { OwnerPlan } from "../../lib/subscriptions";

// A common ground plane keeps the skylines aligned as the portfolio grows.
function Block({ x, y, floors }: { x: number; y: number; floors: number }) {
  const h = floors * 13 + 3;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform="skewY(21)">
        <path d={`M-38 0v-${h}H0V0Z`} fill="#fffdf4" />
        <path d={`M-38 0v-${h}h7V0`} fill="var(--wall)" />
        {Array.from({ length: floors }, (_, i) => (
          <g key={i} transform={`translate(0 ${-13 * (i + 1)})`}>
            <path d="M-36 0h3v8h-3zm8 0h10v9h-10zm13 0h10v9h-10z" fill="var(--glass)" />
            <path d="M-27 1h6l-6 6zm13 0h6l-6 6z" fill="#fff" opacity=".28" />
            <path d="M-30 6h28v4h-28z" fill="var(--balcony)" opacity=".94" />
            <path d="M-31 10H0v2h-31z" fill="#fff" />
            <path d="M-31 12H0v1h-31z" fill="#3b5156" opacity=".22" />
          </g>
        ))}
      </g>
      <g transform="skewY(-21)">
        <path d={`M0 0v-${h}h28V0Z`} fill="var(--wall)" />
        <path d={`M18 0v-${h}h10V0Z`} fill="var(--shade)" opacity=".52" />
        {Array.from({ length: floors }, (_, i) => (
          <path key={i} transform={`translate(0 ${-13 * (i + 1)})`}
            d="M3 0h4v8H3zM10 0h4v8h-4zm11 0h4v8h-4z" fill="var(--shade)" />
        ))}
        <path d="M4 0v-11h11V0M2-11v-2h15v2" fill="var(--glass)" />
      </g>
      <g transform={`translate(0 ${-h})`}>
        <path d="M-40-15  -10-27 30-12 0 0Z" fill="#fff" />
        <path d="M-35-15-10-25 25-12 0-2Z" fill="var(--wall)" />
        <path d="M-35-15-10-25 25-12 21-11-10-22-31-14Z" fill="var(--shade)" opacity=".5" />
        <path d="M-40-15 0 0v3l-40-15" fill="#fff" />
        <path d="M0 0 30-12v3L0 3" fill="var(--balcony)" />
        <path d="M-18-15v-6l11 4v6Z" fill="#fffef9" />
        <path d="M-7-17 2-21v6l-9 4Z" fill="var(--shade)" />
        <path d="M-18-21-9-25 2-21-7-17Z" fill="#fff" />
      </g>
    </g>
  );
}

function Tree({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse rx="8" ry="2" fill="#0f766e" opacity=".2" />
      <path d="M0-5C-14-5-5-31 0-31S14-5 0-5" fill="#66b78d" />
      <path d="M0-5C7-14 1-26 0-31S14-5 0-5" fill="#298377" />
      <path stroke="#286c62" strokeWidth="1.5" d="M0 0v-15m0 6-3-3" />
    </g>
  );
}

export function PlanArtwork({ plan }: { plan: OwnerPlan }) {
  return (
    <svg viewBox="0 0 160 135" className="tier-art" aria-hidden="true">
      <circle cx="88" cy="69" r="53" fill="var(--sky)" />
      <g fill="#fff" opacity=".85">
        <path d="M6 53q0-6 8-6c1-12 17-13 20-3q10-2 12 9Z" />
        <path d="M109 34q0-6 8-6c3-10 17-9 18 1q8 0 8 5Z" />
      </g>
      <path d="M28 30q4-1 6 3 2-4 6-4m-1-9q3 0 5 3 1-3 5-3" fill="none" stroke="var(--glass)" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M10 100 79 76 154 100 82 130Z" fill="var(--wall)" opacity=".5" />
      <path d="M22 99 85 76 144 99 82 123Z" fill="var(--shade)" opacity=".32" />
      <Tree x={33} y={95} scale={1.18} />
      {plan === "pro" && <Block x={60} y={94} floors={4} />}
      {(plan === "micro" || plan === "pro") && <Block x={111} y={98} floors={plan === "pro" ? 5 : 3} />}
      <Block x={plan === "free" || plan === "starter" ? 86 : 75} y={113}
        floors={plan === "free" ? 2 : plan === "starter" ? 3 : plan === "micro" ? 4 : 6} />
      <Tree x={120} y={108} scale={1.16} />
      <Tree x={133} y={103} scale={.76} />
      <Tree x={44} y={107} scale={.76} />
      <Tree x={55} y={112} scale={.53} />
    </svg>
  );
}
