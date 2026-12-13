"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Clock, Crown, Gift, Grid3x3, Sparkles, Truck, Wallet } from "lucide-react";
import { AnnouncementBar } from "@/components/store/announcement-bar";
import { BrandMarkSlide } from "@/components/store/brand-mark-slide";
import { ProductImage } from "@/components/brand/product-image";
import { GROUPS } from "@/lib/fashion";
import { clock, magicLabel, magicState, type DealBoxConfig } from "@/lib/magic-hours";
import type { Category } from "@/types";
import type { CmsSite, HeroSlide } from "@/lib/cms/types";
import { cn } from "@/lib/utils";

/** Compact, shopping-first hero in the Myntra/Ajio style:
 *   - the ManaBrand logo flow plays first (slide 0, kept for brand recall)
 *   - top tabs jump straight to All / Men / Women
 *   - a horizontal rail of real categories (Shirts, Jeans, Sarees, Kurtis, Footwear ...)
 *     lets the shopper land on the exact aisle they want in one tap
 *   - a Deal Box strip surfaces the magic-hours countdown (or a 24/7 members-open badge)
 *   - a slim offer strip reminds shoppers of the honest value (Deal Box free delivery, COD)
 * All content below the loader stays inside roughly one mobile screen so the Popular Categories
 * section is visible without having to scroll.
 */
export type HeroSlideData = HeroSlide;

const STOCK: Record<string, string> = {
  women: "1609357605129-26f69add5d6e",
  men: "1488161628813-04466f872be2",
};
const DEFAULT_STOCK = "1488161628813-04466f872be2";
const WIDTHS = [640, 1024, 1536, 2200] as const;
const urlAt = (s: HeroSlide, w: number) => (s.image ? `${s.image}?w=${w}&auto=format&q=75` : `https://images.unsplash.com/photo-${STOCK[s.category ?? ""] ?? DEFAULT_STOCK}?auto=format&fit=crop&crop=entropy&w=${w}&h=${Math.round(w * 0.66)}&q=70`);
const photoProps = (s: HeroSlide) => ({ src: urlAt(s, 1024), srcSet: WIDTHS.map((w) => `${urlAt(s, w)} ${w}w`).join(", "), sizes: "100vw" });

const AUTOPLAY_MS = 6000;

export function EcommerceHero({
  slides, site, categories, dealBox,
}: {
  slides: HeroSlideData[];
  site: Pick<CmsSite, "announcementEnabled" | "announcements">;
  categories: Category[];
  dealBox: DealBoxConfig;
}) {
  const n = slides.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const go = useCallback((k: number) => setI(((k % n) + n) % n), [n]);

  useEffect(() => {
    if (n < 2 || paused || document.visibilityState === "hidden" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((v) => (v + 1) % n), AUTOPLAY_MS);
    return () => clearTimeout(t);
  }, [i, paused, n]);

  useEffect(() => {
    const onVis = () => setPaused(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const onTouchStart = (e: React.TouchEvent) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current; touch.current = null; if (!s) return;
    const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? i + 1 : i - 1);
  };

  return (
    <section aria-label="Shop by category"
      data-theme="dark" data-round
      className="relative isolate -mt-[68px] flex min-h-[72svh] flex-col overflow-hidden bg-black text-white lg:-mt-[80px] lg:min-h-[100svh]">
      {/* backdrop: branded flow for slide 0, photo slides after */}
      <div className="relative flex-1 overflow-hidden"
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
        onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="flex size-full transition-transform duration-[900ms] ease-[cubic-bezier(0.65,0,0.2,1)]" style={{ transform: `translateX(-${i * 100}%)` }}>
          {slides.map((s, k) => {
            const active = k === i;
            return (
              <div key={k} role="group" aria-roledescription="slide" aria-label={`${k + 1} of ${n}`} aria-hidden={!active} inert={!active} className="relative size-full shrink-0 overflow-hidden">
                {k === 0 ? (
                  <BrandMarkSlide active={active} />
                ) : (
                  <>
                    <div className="absolute inset-0 -z-20">
                      <picture>
                        {s.mobileImage && <source media="(max-width: 767px)" srcSet={s.mobileImage} />}
                        <img {...photoProps(s)} alt="" decoding="async" className="size-full object-cover brightness-110 saturate-110" loading="lazy" />
                      </picture>
                    </div>
                    <div aria-hidden className="absolute inset-0 -z-10 bg-black/35" />
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Slide dots */}
        {n > 1 && (
          <div className="pointer-events-auto absolute inset-x-0 bottom-3 z-10 flex items-center justify-center" role="tablist" aria-label="Choose slide">
            <div className="flex items-center rounded-full bg-black/40 px-1.5 backdrop-blur-sm">
              {slides.map((_, k) => (
                <button key={k} type="button" role="tab" aria-selected={k === i} aria-label={`Slide ${k + 1}`} onClick={() => go(k)} className="group px-1.5 py-2.5">
                  <span className={cn("block h-1.5 rounded-full transition-all duration-500", k === i ? "w-7 bg-white" : "w-1.5 bg-white/50 group-hover:bg-white/80")} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Shopping panel — pinned to the bottom of the hero, floats above the photo */}
      <ShoppingPanel categories={categories} dealBox={dealBox} />

      <AnnouncementBar site={site} />
    </section>
  );
}

function ShoppingPanel({ categories, dealBox }: { categories: Category[]; dealBox: DealBoxConfig }) {
  // Top row: 6 real categories, Footwear last with a Coming-soon pill if it has no products.
  const featured = pickFeaturedCategories(categories, 6);

  return (
    <div className="relative z-10 bg-white text-black">
      {/* top tabs: All / Men / Women */}
      <nav aria-label="Shop by section" className="border-b border-black/[0.06]">
        <ul className="container-page flex items-end gap-6 overflow-x-auto pt-3 sm:gap-8">
          <Tab href="/shop" label="ALL" active />
          {GROUPS.map((g) => <Tab key={g.id} href={`/${g.id}`} label={g.name.toUpperCase()} />)}
          <li className="ml-auto py-3">
            <Link href="/#categories" aria-label="All categories" className="grid size-9 place-items-center rounded-xl bg-black text-white">
              <Grid3x3 className="size-4" />
            </Link>
          </li>
        </ul>
      </nav>

      {/* category icons rail */}
      <div className="container-page">
        <ul className="no-scrollbar -mx-4 flex gap-5 overflow-x-auto px-4 py-4 sm:gap-7">
          {featured.map((c) => (
            <li key={c.slug} className="shrink-0 text-center">
              <Link href={`/category/${c.slug}`} className="group inline-flex flex-col items-center gap-1.5">
                <span className="relative grid size-[62px] place-items-center overflow-hidden rounded-full border border-black/5 bg-neutral-100 transition-transform duration-200 group-hover:scale-[1.04] sm:size-[74px]">
                  <span className="size-[88%] overflow-hidden rounded-full">
                    <ProductImage photo={c.photo} seed={c.slug} sizes="74px" rounded={false} />
                  </span>
                  {c.soon && <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-white">Soon</span>}
                </span>
                <span className="text-[11.5px] font-semibold tracking-tight sm:text-[12.5px]">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* Deal Box countdown / welcome strip */}
      <DealBoxStrip dealBox={dealBox} />

      {/* Honest offer strip */}
      <div className="border-t border-black/[0.06] bg-gradient-to-r from-primary/5 via-white to-primary/5">
        <div className="container-page flex flex-wrap items-center justify-center gap-x-5 gap-y-1 py-2 text-center text-[11px] font-semibold text-black/70 sm:text-[12.5px]">
          <span className="inline-flex items-center gap-1.5"><Truck className="size-3.5 text-primary" /> Free delivery for Deal Box members</span>
          <span aria-hidden className="text-black/20">·</span>
          <span className="inline-flex items-center gap-1.5"><Wallet className="size-3.5 text-primary" /> Cash on Delivery available</span>
        </div>
      </div>
    </div>
  );
}

function Tab({ href, label, active }: { href: string; label: string; active?: boolean }) {
  return (
    <li className="relative">
      <Link href={href} className={cn("relative inline-flex items-center pb-3 pt-1 text-[13px] font-bold tracking-[0.08em] transition-colors sm:text-[14px]", active ? "text-primary" : "text-black/60 hover:text-black")}>
        {label}
        {active && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-primary" />}
      </Link>
    </li>
  );
}

function DealBoxStrip({ dealBox }: { dealBox: DealBoxConfig }) {
  const [st, setSt] = useState<{ live: boolean; msLeft: number } | null>(null);

  // Live countdown only matters when the daily magic-hours mode is on. The 24/7 case is a static
  // badge. We keep the effect gated to avoid a 1-second rerender on a static strip.
  useEffect(() => {
    if (dealBox.allDay) return;
    const tick = () => setSt(magicState(dealBox));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [dealBox]);

  if (!dealBox.enabled) return null;

  if (dealBox.allDay) {
    return (
      <Link href="/#dealbox-heading" className="group flex items-center gap-3 border-t border-black/[0.06] bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-4 py-2.5 sm:px-6">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-white"><Gift className="size-[18px]" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="size-3" /> Welcome gift
          </span>
          <span className="block truncate text-[13.5px] font-bold text-black">Mana Deal Box is open 24/7 · ₹500 welcome wallet inside</span>
        </span>
        <span className="hidden shrink-0 items-center gap-1 rounded-full bg-primary px-3.5 py-1.5 text-[12px] font-bold text-white sm:inline-flex">
          Join now <ArrowRight className="size-3.5" />
        </span>
        <ArrowRight className="size-5 shrink-0 text-primary sm:hidden" />
      </Link>
    );
  }

  const live = st?.live ?? false;
  const left = st?.msLeft ?? 0;
  const label = magicLabel(dealBox);

  return (
    <Link href="/#dealbox-heading" className="group flex items-center gap-3 border-t border-black/[0.06] bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-4 py-2.5 sm:px-6">
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-white", live ? "bg-primary" : "bg-black")}>
        {live ? <Crown className="size-[18px]" strokeWidth={2.2} /> : <Clock className="size-[18px]" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
          <Sparkles className="size-3" /> {live ? "Mana Deal Box · Live" : "Mana Deal Box opens in"}
        </span>
        <span className="block truncate text-[13.5px] font-bold tabular text-black">
          {st ? (live ? `${clock(left)} left · members only` : `${clock(left)} · daily ${label}`) : `Daily magic hours · ${label}`}
        </span>
      </span>
      <span className="hidden shrink-0 items-center gap-1 rounded-full bg-primary px-3.5 py-1.5 text-[12px] font-bold text-white sm:inline-flex">
        {live ? "Shop deals" : "Join now"} <ArrowRight className="size-3.5" />
      </span>
      <ArrowRight className="size-5 shrink-0 text-primary sm:hidden" />
    </Link>
  );
}

/** Pick up to `max` categories to show as round tiles.
 *  Prefer live ones first, then a Coming-soon Footwear (if present) at the end so the row looks
 *  full even when some groups aren't open yet. Order preserved for stability across SSR hydration. */
function pickFeaturedCategories(cats: Category[], max: number): (Category & { soon?: boolean })[] {
  const live = cats.filter((c) => (c.productCount ?? 0) > 0).slice(0, max);
  if (live.length >= max) return live;
  const comingSoon = cats.filter((c) => (c.productCount ?? 0) === 0).map((c) => ({ ...c, soon: true }));
  return [...live, ...comingSoon].slice(0, max);
}
