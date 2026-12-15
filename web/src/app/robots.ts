import type { MetadataRoute } from "next";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://truebulkbill.com.au";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/checkins", "/api/practice", "/practice"],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
