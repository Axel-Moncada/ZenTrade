import type { MetadataRoute } from "next";
import { getIndexableUrls } from "@/lib/seo/site-urls";

// Revalidar cada hora (igual que /blog y /blog/[slug]) para que entren los posts programados sin redeploy
export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  return getIndexableUrls().map((entry) => ({
    url: entry.url,
    lastModified: new Date(entry.lastModified),
  }));
}
