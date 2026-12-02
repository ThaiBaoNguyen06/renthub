import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

// Public pages are crawlable; dashboards, auth and APIs are not (architecture §6.6).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/host", "/agent", "/admin", "/account", "/api", "/login", "/register", "/forgot-password", "/reset-password"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
