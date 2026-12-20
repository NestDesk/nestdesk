import { ImageResponse } from "next/og";
import { homeMessage } from "../../lib/seo";

export const dynamic = "force-static";

// A single, cacheable card for social crawlers. No live dashboard or account data.
export function GET() {
  return new ImageResponse(
    <div style={{
      display: "flex", flexDirection: "column", width: "100%", height: "100%",
      padding: "68px 76px", background: "linear-gradient(115deg, #12131c 44%, #0b514b)",
      color: "white", justifyContent: "space-between", fontWeight: 700,
    }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 46, letterSpacing: -2 }}>
        <svg width="55" height="50" viewBox="0 0 36 32" style={{ marginRight: 14 }}>
          <path fill="#ffffff" d="M.8 29 9.1 3h6.6L7.4 29zM9.1 3h6.6l11.2 26h-6.6z" />
          <path fill="#81f9cb" d="M20.3 29 28.6 3h6.6l-8.3 26z" />
        </svg>
        NestDesk
      </div>
      <div style={{ display: "flex", flexDirection: "column", fontSize: 88, lineHeight: 1.08, letterSpacing: -4 }}>
        <span style={{ marginBottom: 24, color: "#c5e6de", fontSize: 30, letterSpacing: 0 }}>
          {homeMessage.audience}
        </span>
        <span>{homeMessage.lead}</span>
        <span style={{ color: "#81f9cb" }}>{homeMessage.highlight}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 30 }}>
        <span>Rent tracking · Room occupancy · WhatsApp reminders</span>
        <span style={{ color: "#81f9cb" }}>nestdesk.in</span>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
