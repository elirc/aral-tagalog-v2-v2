import type { MetadataRoute } from "next";
import { isIndexable, siteUrl } from "@/lib/site";

// Only the stable public pages. The 11,397 lesson routes are deliberately not
// enumerated: lessons unlock in order, so a crawler landing on one gets a
// locked page, and listing them would be a large, low-value file.
export default function sitemap(): MetadataRoute.Sitemap {
  if (!isIndexable()) return [];
  const origin = siteUrl();
  return [
    { url: `${origin}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${origin}/words`, changeFrequency: "monthly", priority: 0.7 },
  ];
}
