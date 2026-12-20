import { useId } from "react";

function Tomato({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M0-15C13-21 23-10 21 2S10 20-2 19-23 10-22-2-12-20 0-15Z" fill="#ed4e36" />
      <path d="M-20 2C-14 17 14 18 16-10 28 2 17 19 1 19-10 20-19 13-20 2Z" fill="#bf3227" />
      <path d="M-19-3C-19-10-13-15-7-13-3-11-15 1-19-3Z" fill="#ff9470" />
      <path d="M-1-15Q-9-21-14-17L-6-14Q-12-13-14-7L-2-12Q1-5 8-6L3-13 14-12Q9-18 2-16Z" fill="#176849" />
      <path d="M0-14Q-2-19 2-23" fill="none" stroke="#37813f" strokeWidth="3" />
    </g>
  );
}

function Carrot({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M-2 2C-3-8-22-16-15-22-8-27-3-12-2-10-6-34 6-36 5-23L3-12C9-25 17-24 15-17S6-9 3 3Z" fill="#338653" />
      <path d="M0 3C-12-7-19 5-13 9S-4 9-1 13M1 3C6-9 20-14 17-6 15-1 7-2 1 7" fill="#87bd41" />
      <path d="M-13 13C-15-4 15-5 13 13Q10 44 2 66C0 72-3 68-5 60Z" fill="#ff922c" />
      <path d="M4 1Q9 6 6 24L-1 68Q5 67 13 13 14 3 4 1Z" fill="#e46521" />
      <path d="M-9 12Q-10 8-5 6" fill="none" stroke="#ffcf6d" strokeWidth="3" />
      <path d="M-12 19H-5M5 27H11M-9 37H-4M2 48H6" stroke="#d65b22" strokeWidth="2" />
    </g>
  );
}

export function PantryArtwork() {
  const id = useId();
  return (
    <svg viewBox="0 0 300 170" className="pantry-art" aria-hidden="true" fill="none"
      strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <radialGradient id={id + "-shadow"}>
          <stop stopColor="#00392e" stopOpacity=".32" />
          <stop offset="1" stopColor="#004a39" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + "-basket"} x2=".24" y2="1">
          <stop stopColor="#28c2a0" />
          <stop offset="1" stopColor="#098473" />
        </linearGradient>
        <linearGradient id={id + "-oil"}>
          <stop stopColor="#eba42c" />
          <stop offset=".28" stopColor="#ffdb54" />
          <stop offset=".75" stopColor="#ffc239" />
          <stop offset="1" stopColor="#d97918" />
        </linearGradient>
      </defs>

      <ellipse cx="151" cy="145" rx="140" ry="22" fill={`url(#${id}-shadow)`} />
      <ellipse cx="153" cy="145" rx="98" ry="11" fill="#094638" opacity=".12" />
      <path d="M20 77Q21 69 28 68 21 67 20 59 19 67 12 68 19 69 20 77ZM253 42Q254 34 261 33 254 32 253 24 252 32 245 33 252 34 253 42Z" fill="#eeb638" />
      <path d="M117 9V21M111 15H123M271 81V91M266 86H276" stroke="#55ba94" strokeWidth="2.5" />
      <circle cx="53" cy="29" r="2.7" fill="#84ba43" />
      <circle cx="239" cy="53" r="2.3" fill="#ff9a37" />

      {/* Back rim, then the taller groceries. */}
      <path d="M53 81 99 61 240 70 199 95Z" fill="#065449" stroke="#15977e" strokeWidth="5" />
      <g transform="translate(90 51) rotate(-12)">
        <path d="M-9-31H9V-18C9-11 20-12 20 1V47H-20V1C-20-12-9-11-9-18Z" fill={`url(#${id}-oil)`} />
        <rect x="-11" y="-41" width="22" height="13" rx="3" fill="#09544a" />
        <path d="M-8-38H7M-9-26H9" stroke="#36ae8e" strokeWidth="3" />
        <path d="M-5-21V-16C-5-9-15-9-15 1" stroke="#fff3b5" strokeWidth="4" />
        <path d="M-20 4Q0 8 20 4V33Q0 37-20 33Z" fill="#fff4cf" />
        <path d="M10 5 20 4V33L10 34Z" fill="#ead798" />
        <path d="M0 10C-3 15-8 19-7 23-5 31 7 30 7 22 7 18 3 15 0 10Z" fill="#d99021" />
        <path d="M-4 23Q-3 26 0 26" stroke="#fff4cf" strokeWidth="2" />
      </g>
      <Carrot transform="translate(192 33) rotate(18) scale(.94)" />
      <Carrot transform="translate(216 44) rotate(35)" />

      {/* A grain sack gathered at the neck. */}
      <g transform="translate(141 37) rotate(6)">
        <path d="M-9-6-18-24Q-9-20-2-27L6-22 18-26 9-6Z" fill="#ead1a4" />
        <path d="M-3-6-8-22-2-27 4-6M6-6 10-22 18-26 9-6" fill="#fff2d4" />
        <path d="M-9-6C-12 6-32 4-33 30L-37 65H36L33 28C30 6 12 3 9-6Z" fill="#fff4dc" stroke="#e2c190" strokeWidth="1.5" />
        <path d="M9-6C8 8 21 8 20 28L15 65H36L33 28C30 6 12 3 9-6Z" fill="#e4c18e" />
        <path d="M-6-3-14 7M3-2 7 5" stroke="#dcb582" strokeWidth="2.5" />
        <path d="M-10-7H10M-10-4H9M9-5Q19-2 18 6M9-6Q19-10 24-6" stroke="#a95e34" strokeWidth="3" />
        <path d="M-4 48V20" stroke="#c3873b" strokeWidth="2.5" />
        <path d="M-4 23Q-11 17-4 10-3 11-1 16-1 20-4 23ZM-6 30Q-16 29-16 19-6 21-6 30ZM-2 30Q-2 21 8 19 8 29-2 30ZM-6 41Q-16 40-16 30-6 32-6 41ZM-2 41Q-2 32 8 30 8 40-2 41Z" fill="#d89c43" />
      </g>

      {/* Loose greens overlap the bottle and spill past the rim. */}
      <path d="M83 91C54 82 38 78 33 68 26 60 40 55 43 59 33 48 45 39 53 48 51 33 65 36 67 47 74 41 80 49 76 60 90 55 89 74 83 91Z" fill="#438e40" />
      <path d="M78 91Q67 64 48 52M64 67 61 52M70 76 47 68" stroke="#a6ce58" strokeWidth="2.5" />
      <path d="M84 90C65 75 74 59 81 63 80 52 97 53 94 66 102 57 112 68 106 75 115 83 93 92 84 90Z" fill="#92c845" />
      <path d="M84 88 91 65M88 77 100 70" stroke="#4f953a" strokeWidth="2.5" />
      <path d="M196 93C192 77 209 56 225 63 236 48 248 57 245 66 260 61 264 78 249 83 251 94 228 96 196 93Z" fill="#58ab4b" />
      <path d="M194 91Q227 72 249 74M227 78 238 64M218 81 236 86" stroke="#bbe36c" strokeWidth="2.7" />
      <Tomato transform="translate(165 84) rotate(12) scale(1.03)" />
      <Tomato transform="translate(115 88) rotate(-14) scale(.83)" />
      <path d="M135 94Q129 74 116 75 114 85 135 94Z" fill="#599b36" />
      <path d="M134 93Q134 76 151 74 151 89 134 93Z" fill="#96c849" />

      {/* Tapered market crate with inset vents and a folded lip. */}
      <path d="M54 84 200 92 192 150Q191 155 184 154L75 146Q68 146 67 140Z" fill={`url(#${id}-basket)`} />
      <path d="M200 92 241 73 230 128Q229 135 224 137L190 153Z" fill="#086555" />
      <path d="M57 93 199 102 198 108 59 98Z" fill="#067564" opacity=".55" />
      <path d="M199 102 239 83 238 89 198 108Z" fill="#024b42" />
      <path d="M53 79 200 88 244 69V79Q244 83 240 84L199 102 53 93Q49 93 49 89V83Q49 79 53 79Z" fill="#29c6a6" />
      <path d="M200 88 244 69V79Q244 83 240 84L199 102Z" fill="#0c907d" />
      <path d="M52 80 200 89 242 70" stroke="#7be1b6" strokeWidth="2.5" />
      <path d="M69 100 78 139Q79 142 82 142L181 149" stroke="#53c9a3" strokeWidth="2" />
      <g transform="matrix(1 .065 0 1 130 126)" strokeWidth="8">
        {[-45, -31, 31, 45].map((x) => (
          <g key={x} transform={`translate(${x} 0) skewX(${-x / 6})`}>
            <path d="M0-9V12" stroke="#48c7a1" />
            <path d="M0-11V10" stroke="#056456" />
          </g>
        ))}
        <circle r="19" fill="#087968" />
        <circle cy="-2" r="18" fill="#ffe6a2" />
        <path d="M0 10C0-1-13 1-13-9-4-9 1-5 0 3 0-9 6-12 12-13 13-2 2-1 0 10Z" fill="#14865e" />
      </g>
      <path d="M207 110 204 132M218 105 214 127M229 100 225 122" stroke="#003f39" strokeWidth="6" />
      <path d="M207 135 211 133M217 130 220 128M227 125 229 124" stroke="#2aa188" strokeWidth="2" />

      <ellipse cx="233" cy="150" rx="30" ry="5" fill="#124d38" opacity=".17" />
      <Tomato transform="translate(228 133) rotate(-12) scale(.97)" />
      <path d="M242 146Q251 122 272 130 265 149 242 146Z" fill="#3b9b5b" />
      <path d="M242 146 264 134" stroke="#1a6a4f" strokeWidth="2" />
      <path d="M60 137C48 135 38 125 38 114 52 113 60 123 60 137Z" fill="#7cb941" />
      <path d="M60 137Q41 125 26 132 39 146 60 137Z" fill="#29885e" />
      <path d="M58 136 44 120" stroke="#40914e" strokeWidth="2" />
    </svg>
  );
}
