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
