"use client";

import dynamic from "next/dynamic";
import type { CmsLink, HeaderItem } from "@/lib/cms/types";

/* Deferred overlays & chrome: click-triggered or session-triggered only, never visible at first
 * paint. Code-splitting them keeps the critical path JS small and lets the first scroll become
 * smooth sooner on mobile. Server-rendering is not needed since none of them affect SEO or the
 * initial HTML. Lives in a client-component wrapper because `ssr: false` can't be used from a
 * Server Component in App Router. */
const InstallBanner = dynamic(() => import("@/components/store/install-app").then((m) => m.InstallBanner), { ssr: false });
const MobileMenu = dynamic(() => import("@/components/store/header").then((m) => m.MobileMenu), { ssr: false });
const MiniCart = dynamic(() => import("@/components/store/mini-cart").then((m) => m.MiniCart), { ssr: false });
const SearchOverlay = dynamic(() => import("@/components/store/search-overlay").then((m) => m.SearchOverlay), { ssr: false });
const WhatsAppButton = dynamic(() => import("@/components/store/whatsapp-button").then((m) => m.WhatsAppButton), { ssr: false });
const WelcomeWalletPopup = dynamic(() => import("@/components/store/welcome-wallet-popup").then((m) => m.WelcomeWalletPopup), { ssr: false });

export function DeferredOverlays({
  menuItems, menuQuickLinks, searchTrending,
}: {
  menuItems: HeaderItem[];
  menuQuickLinks: CmsLink[];
  searchTrending: string[];
}) {
  return (
    <>
      <InstallBanner />
      <MobileMenu items={menuItems} quickLinks={menuQuickLinks} />
      <SearchOverlay trending={searchTrending} />
      <MiniCart />
      <WhatsAppButton />
      <WelcomeWalletPopup />
    </>
  );
}
