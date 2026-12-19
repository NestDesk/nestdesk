import "./ResidenceScene.css";

// Decorative streetscape shared by the account forms and both portal profiles.
function Balcony({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="44" height="28" fill="var(--glass)" />
      <path d="M14 0v28M30 0v28M0 7h44" stroke="var(--wall)" strokeWidth="2" />
      <path d="M-6 16h56v13H-6zM0 16v13m6-13v13m6-13v13m6-13v13m6-13v13m6-13v13m6-13v13m6-13v13" />
      <path d="M-9 28h62v4H-9z" fill="var(--wall)" />
    </g>
  );
}

function Tree({ x, height }: { x: number; height: number }) {
  return (
    <g transform={`translate(${x} 181) scale(${height / 100})`}>
      <path d="M0-100c-13 0-21 34-21 52a21 21 0 0 0 42 0c0-18-8-52-21-52Z" fill="var(--leaf)" />
      <path d="M0 0v-79M0-40l12-15M0-53l-9-12" />
    </g>
  );
}

export function ResidenceScene() {
  return (
    <svg className="residence-scene" viewBox="0 0 510 182" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round">
      <circle cx="180" cy="76" r="43" fill="var(--sun)" stroke="none" />
      <path opacity=".48" d="M35 83h41a9 9 0 0 0-11-8 12 12 0 0 0-22 4q-6-1-8 4ZM403 37h52a11 11 0 0 0-13-6 15 15 0 0 0-27-1q-9-2-12 7Z" />
      <path d="M97 54q6-2 10 4 2-7 9-7m-2-12q5-2 8 3 2-5 7-5m92 0q5-1 9 4 2-6 9-6" />
      <path d="M0 181v-38h46v-28h19V96h29v53h13V89h22v-8h8v8h17v29h61v63ZM392 181V85h24V65h22v28h23V51h30v42h19v88Z"
        fill="currentColor" stroke="none" opacity=".11" />
      <path d="M26 181q7-18 23-13 8-18 24-9 12-36 50-18 6-20 38-11l26 51Z" fill="var(--shade)" />
      <Tree x={125} height={72} />
      <Tree x={102} height={54} />
      <path d="M180 181V69h95v112zM349 181V78h90v103Z" fill="var(--wall)" />
      <path d="M174 64h102v6H174zm178 8h93v6h-93z" fill="var(--shade)" />
      <path d="M191 63V51h69v12m-69-8h69m-59 0v8m12-8v8m12-8v8m12-8v8m12-8v8m132 8V57h49v14m-49-10h49m-37 0v10m12-10v10m12-10v10" />
      <path d="M242 51V34m-7 4h14m-11-5h8" />
      {[85, 133].map((y) => <Balcony key={y} x={201} y={y} />)}
      {[90, 136].map((y) => <Balcony key={y} x={380} y={y} />)}
      <path d="M282 30V16h47v14m11 0V7m-6 6h12" fill="var(--shade)" />
      <path d="M261 181V34h101v147Z" fill="var(--shade)" />
      <path d="M261 181V34h82v147Z" fill="var(--wall)" />
      <path d="M255 28h113v7H255zm0 48h113v5H255zm0 48h113v5H255Z" fill="var(--shade)" />
      {[48, 96, 144].map((y) => (
        <g key={y} transform={`translate(275 ${y})`}>
          <path d="M0 0h20v28H0zm34 0h20v28H34z" fill="var(--glass)" />
          <path d="M10 0v28M0 9h20M44 0v28M34 9h20" stroke="var(--wall)" strokeWidth="2" />
          <path d="M74 0h6v26h-6Z" fill="var(--glass)" />
        </g>
      ))}
      <path d="M277 181v-42h50v42Z" fill="var(--wall)" />
      <path d="M286 181v-35h32v35zm16-34v34" fill="var(--glass)" />
      <path d="M299 162v7m6-7v7" stroke="var(--wall)" />
      <path d="M269 136h66v5h-66zm9 40h48v5h-48z" fill="var(--shade)" />
      <Tree x={174} height={95} />
      <Tree x={445} height={106} />
      <Tree x={475} height={79} />
      <path fill="var(--leaf)" d="M53 182q5-14 20-10 11-18 24-7 14-4 17 5 30-22 41 1 12-7 15 0 13-12 22-2 24-20 37 2 19-2 22 11Zm292 0q1-20 22-12 14-18 33-3 14-10 24 2 19-10 31 2 9-7 19-4 16-20 36-8v23Z" />
    </svg>
  );
}
