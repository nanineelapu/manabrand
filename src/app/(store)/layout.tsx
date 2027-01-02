import { getNavContent, getSiteContent, resolveHeader } from "@/lib/cms";
import { Preloader } from "@/components/store/preloader";
import { CtaBand } from "@/components/store/cta-band";
import { RegisterServiceWorker } from "@/components/store/install-app";
import { Footer } from "@/components/store/footer";
import { RouteProgress } from "@/components/ui/route-progress";
import { StoreHeader } from "@/components/store/header";
import { StoreDataProvider, type CouponLite } from "@/components/store/store-data";
import { MobileTabBar } from "@/components/store/tab-bar";
import { ShopperSync } from "@/components/store/shopper-sync";
import { CartGuard } from "@/components/store/cart-guard";
import { DeferredOverlays } from "@/components/store/deferred-overlays";
import { Toaster } from "@/components/ui/toaster";
import { getMaintenanceConfig, getPublicCoupons, getCategories, getShippingConfig, getSubcategoryMap, getTrendingSearches, getStoreProductsLite } from "@/lib/data";
import { groupOf } from "@/lib/fashion";
import { unisexMirror } from "@/lib/unisex";
import { MaintenanceGate } from "@/components/store/maintenance-gate";

/**
 * Public pages are cached and refreshed in the background at most once an hour. Every refresh is a billed "ISR write" on Vercel and these pages are heavy,
 * so a short time here ran the free allowance out. Admin edits still show at once (see clearDataCache); only changes that bypass the admin
 * (for example the stock going down when a customer orders) can take up to an hour to show on a page. Checkout always checks the real stock.
 */
export const revalidate = 3600;

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const [categories, trending, coupons, subs, lite, shipping, maintenance, [site, navContent]] = await Promise.all([
    getCategories(),
    getTrendingSearches(),
    getPublicCoupons(),
    getSubcategoryMap(),
    getStoreProductsLite(),
    getShippingConfig(),
    getMaintenanceConfig(),
    Promise.all([getSiteContent(), getNavContent()]),
  ]);
  // the menu only lists Men / Women categories and sub-categories that have at least one live product
  const live = new Map<string, Set<string>>();
  const mark = (cat: string, sub: string) => { if (!live.has(cat)) live.set(cat, new Set()); live.get(cat)!.add(sub); };
  for (const p of lite) { mark(p.category, p.sub); const m = p.unisex ? unisexMirror(p.category) : undefined; if (m) mark(m, p.sub); }   // a unisex product also fills the matching category on the other side
  const navCategories = categories.filter((c) => !groupOf(c.slug) || live.has(c.slug));
  const navSubs = Object.fromEntries(Object.entries(subs).map(([slug, list]) => [slug, list.filter((label) => live.get(slug)?.has(label))]));
  const headerItems = resolveHeader(navContent, navCategories, navSubs);
  const couponLite: CouponLite[] = coupons
    .filter((c) => c.status === "active")
    .map(({ code, description, type, value, minOrder, maxDiscount }) => ({
      code,
      description,
      type,
      value,
      minOrder,
      maxDiscount,
    }));

  const shop = (
    <div data-surface="store" className="flex min-h-dvh flex-col overflow-x-clip bg-bg text-fg">
      <StoreDataProvider coupons={couponLite} shipping={shipping}>
        <RouteProgress />
        <RegisterServiceWorker />
        <Preloader />
        <StoreHeader items={headerItems} accountLabel={navContent.accountLabel} />
        <main id="main" className="flex-1">{children}</main>
        <CtaBand site={site} />
        <Footer site={site} nav={navContent} />
        <CartGuard />
        <ShopperSync />
        <MobileTabBar />
        <DeferredOverlays menuItems={headerItems} menuQuickLinks={navContent.mobileQuickLinks} searchTrending={trending} />
        <Toaster offsetBottom />
      </StoreDataProvider>
    </div>
  );
  // Maintenance mode (Admin → Settings → Maintenance): shoppers get the "adding products, please wait" page; an admin can still preview the shop
  return maintenance.enabled ? <MaintenanceGate config={maintenance}>{shop}</MaintenanceGate> : shop;
}
