import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "**.supabase.co" },   // uploaded product / banner photos
      { protocol: "https", hostname: "cdn.sanity.io" },
    ],
    // AVIF + WebP and Next's default sizes. Do NOT change these casually: every photo version Vercel has already made is stored under these
    // exact settings, and once the monthly free image allowance is used up Vercel refuses to make new versions (402), which breaks the pictures.
    // (FallbackImage shows the original photo if that ever happens.)
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,   // an optimised photo is reused for 30 days
  },
  // NOTE: `cacheComponents` / `partialPrefetching` (enabled by the scaffold) are
  // intentionally off during the mock-data frontend phase. Re-evaluate them when
  // the Supabase data layer lands (see docs/CHECKLIST.md > Phase 7).
  async headers() {
    return [
      // the service worker must always be re-checked, so a new deploy can update it
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
      // Public product lists look the same for every visitor but Next rebuilds them on every visit (they read the filters in the address).
      // This header is read only by Vercel's network (never sent to browsers) and lets it keep a copy for 2 minutes, refreshing quietly in the background.
      // (Setting it from src/proxy.ts did not take effect on Vercel, so it is set here, where Vercel applies it to the route.)
      ...["/shop", "/new", "/sale", "/men", "/women", "/category/:slug", "/collections/:slug", "/sellers/:slug"].map((source) => ({
        source, headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=120, stale-while-revalidate=600" }],
      })),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
