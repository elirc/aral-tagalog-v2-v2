import type { MetadataRoute } from "next";
import { isIndexable, siteUrl } from "@/lib/site";

// robots.txt is a crawling instruction, not access control: account routes are
// still authorised server-side regardless of what is listed here.
export default function robots(): MetadataRoute.Robots {
  if (!isIndexable()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/words"],
      disallow: ["/login", "/register", "/stats", "/lesson/", "/api/", "/_course/"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
