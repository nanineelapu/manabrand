import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/supabase/env";

/** /robots.txt — keep private areas (admin, seller, accounts, checkout) out of search results. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: [
      "/admin", "/seller", "/account", "/cart", "/checkout", "/order-confirmed", "/print", "/studio", "/api",
      // endless filter / sort / search combinations of the same product lists: each one would make the server do work, and they add nothing for search engines
      "/search", "/*?*sort=", "/*?*page=", "/*?*min=", "/*?*max=", "/*?*size=", "/*?*color=", "/*?*seller=", "/*?*rating=", "/*?*discount=", "/*?*sub=",
    ] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
