import { LogoImage } from "@/components/brand/logo";

/**
 * Next's route-level Suspense fallback for the whole (store) group. StoreLayout is an async Server
 * Component that awaits several queries (categories, CMS content, coupons…) before it can render
 * anything — including the client <Preloader>. Without this file there is nothing to paint during
 * that wait, so on a cold PWA launch the native OS splash hands off to a blank screen before our own
 * animation ever starts. This file has no data dependencies, so Next can show it immediately.
 *
 * It reuses the #preloader-style look (same dark background, same centered logo) but plays an
 * indeterminate loop (we have no real progress here) instead of the real 0→100% fill, so the swap
 * to the hydrated <Preloader> — which only plays on an actual first visit and already knows real
 * progress — never flashes a different background or layout.
 */
export default function StoreLoading() {
  return (
    <div id="route-loading" role="status" aria-live="polite" aria-label="Loading ManaBrand">
      <div className="rl-logo">
        <LogoImage size="3xl" priority invert className="h-40 sm:h-52 md:h-60 w-auto max-w-[80vw] sm:max-w-[400px]" />
      </div>
      <div className="rl-track"><div className="rl-bar" /></div>
    </div>
  );
}
