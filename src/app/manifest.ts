import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NestDesk – Property Management",
    short_name: "NestDesk",
    description: "Modern property management platform for PGs, hostels, and co-living spaces.",
    start_url: "/",
    display: "standalone",
    background_color: "#f9f9fb",
    theme_color: "#f9f9fb",
    icons: [{ src: "/nestdesk.svg", sizes: "any", type: "image/svg+xml" }, { src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
