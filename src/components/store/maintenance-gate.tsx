"use client";

import { useEffect, useSyncExternalStore } from "react";
import { PREVIEW_COOKIE, type MaintenanceConfig } from "@/lib/maintenance";
import { MaintenancePage } from "./maintenance-page";

const noop = () => () => {};
const hasPreview = () => document.cookie.split("; ").some((c) => c === `${PREVIEW_COOKIE}=1`);

/**
 * Wraps the whole shop ONLY while maintenance mode is on. Everyone sees the "adding products" page, except an admin who opened "Preview the shop"
 * (a cookie set by /api/preview): they see the real shop with a thin bar on top. The page is built the same for everybody, so it stays saved and reused.
 */
export function MaintenanceGate({ config, children }: { config: MaintenanceConfig; children: React.ReactNode }) {
  const preview = useSyncExternalStore(noop, hasPreview, () => false);

  // shoppers waiting on the page: check again every 2 minutes, so the shop reappears on its own
  useEffect(() => {
    if (preview) return;
    const t = window.setTimeout(() => window.location.reload(), 120_000);
    return () => window.clearTimeout(t);
  }, [preview]);

  if (!preview) return <MaintenancePage config={config} />;
  return (
    <>
      <div className="sticky top-0 z-[100] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-amber-400 px-3 py-2 text-center text-[13px] font-extrabold text-black">
        <span>Maintenance mode is ON — shoppers see the “adding products” page. You are previewing the real shop.</span>
        {/* a plain link on purpose: /api/preview is a route that redirects, not a page */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/api/preview?off=1" className="underline underline-offset-2">Exit preview</a>
      </div>
      {children}
    </>
  );
}
