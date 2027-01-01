import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site-metadata";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    "",
    "/new",
    "/faq",
    "/policies",
    "/online-notepad",
    "/online-notepad-no-sign-up",
  ];
  return pages.map((path) => ({
    url: `${SITE_URL}${path || "/"}`,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.6,
  }));
}
