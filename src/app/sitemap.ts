import type { MetadataRoute } from "next";
import { PUBLIC_PAGE_PATHS } from "../lib/public-routes";
import { siteUrl } from "../lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PAGE_PATHS.map((path) => ({ url: new URL(path, siteUrl).href }));
}
