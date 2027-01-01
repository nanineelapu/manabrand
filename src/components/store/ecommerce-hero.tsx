"use client";

import Link from "@/components/ui/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BellRing, Clock, Crown, Footprints, Gift, Grid3x3, Sparkles, Truck, Wallet } from "lucide-react";
import { BrandMarkSlide } from "@/components/store/brand-mark-slide";
import { ProductImage } from "@/components/brand/product-image";
import { GROUPS, groupOf } from "@/lib/fashion";
import { clock, magicLabel, magicState, type DealBoxConfig } from "@/lib/magic-hours";
import type { Category } from "@/types";
import type { HeroSlide } from "@/lib/cms/types";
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

/** Where the one-line caption sits on each photo slide on desktop — it moves around so the carousel doesn't feel static.
 *  Phones always use the bottom-left, just above the dots. Each property appears once per spot so nothing conflicts. */
const SPOTS = [
  "lg:bottom-[24%] lg:top-auto lg:left-[7%] lg:right-auto lg:items-start lg:text-left",
  "lg:top-[30%] lg:bottom-auto lg:right-[7%] lg:left-auto lg:items-end lg:text-right",
  "lg:top-[30%] lg:bottom-auto lg:left-[7%] lg:right-auto lg:items-start lg:text-left",
  "lg:bottom-[24%] lg:top-auto lg:right-[7%] lg:left-auto lg:items-end lg:text-right",
];

/** The special word(s) in vivid pink, the rest white. */
function Emph({ text, word }: { text: string; word?: string }) {
  const at = word ? text.indexOf(word) : -1;
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<span className="text-[#ff2a85]">{word}</span>{text.slice(at + word!.length)}</>;
}

/** One line of text on a photo slide. Desktop: the headline on a single line. Phones: the short sub-headline (or the headline). */
function SlideCaption({ s, k, active }: { s: HeroSlide; k: number; active: boolean }) {
  const oneLine = s.headline.replace(/\s*\r?\n\s*/g, " ").trim();
  // phones are narrow: take whichever of the short sub-headline / the headline is shorter so it stays on one line
  const short = s.subtitleShort?.trim() ?? "";
  const useShort = short !== "" && (oneLine === "" || short.length <= oneLine.length);
  const phoneText = useShort ? short : oneLine;
  const phoneWord = useShort ? s.subtitleHighlight : s.headlineEmphasis;
  if (!oneLine && !phoneText) return null;
  return (
    <div className={cn(
      "pointer-events-none absolute bottom-14 left-4 right-4 flex flex-col gap-2 transition-all duration-700 ease-out motion-reduce:transition-none",
      SPOTS[(k - 1) % SPOTS.length],
      active ? "translate-y-0 opacity-100 delay-500" : "translate-y-3 opacity-0",
    )}>
      <span aria-hidden className="h-[3px] w-10 rounded-full bg-[#ff2a85]" />
      <p className="font-black leading-tight tracking-[-0.03em] text-white [text-shadow:0_2px_14px_rgb(0_0_0/0.55)]">
        <span className="text-[clamp(17px,5.2vw,24px)] lg:hidden"><Emph text={phoneText} word={phoneWord} /></span>
        <span className="hidden whitespace-nowrap text-[clamp(28px,3vw,48px)] lg:inline"><Emph text={oneLine || phoneText} word={s.headlineEmphasis} /></span>
      </p>
    </div>
  );
}

export function EcommerceHero({
  slides, categories, dealBox, categoryImages,
}: {
  slides: HeroSlideData[];
  categories: Category[];
  dealBox: DealBoxConfig;
  /** category slug → photo URL, set in Sanity (Home page → Category photos). A category not listed keeps its built-in photo. */
  categoryImages?: Record<string, string>;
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
      className="relative isolate -mt-[68px] flex flex-col overflow-hidden bg-black text-white lg:-mt-[80px]">
      {/* backdrop: branded flow for slide 0, photo slides after. Explicit viewport-relative height
          so the shopping panel below can never squeeze this out of view on short phones. */}
      <div className="relative h-[46svh] min-h-[280px] overflow-hidden sm:h-[52svh] lg:h-[64svh]"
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
                    <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-2/5 bg-gradient-to-t from-black/60 to-transparent lg:hidden" />
                    <SlideCaption s={s} k={k} active={active} />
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
      <ShoppingPanel categories={categories} dealBox={dealBox} categoryImages={categoryImages} />
    </section>
  );
}

type TabId = "all" | "men" | "women" | "footwear";

function ShoppingPanel({ categories, dealBox, categoryImages }: { categories: Category[]; dealBox: DealBoxConfig; categoryImages?: Record<string, string> }) {
  const [tab, setTab] = useState<TabId>("all");

  // In-place filtering: tapping MEN swaps the icon rail to men's categories, same for WOMEN.
  // FOOTWEAR is a special case — the category exists (so it's listed in /category/footwear) but
  // has no products yet, so the panel shows a "Coming soon" card instead of the icon rail.
  const scoped = useMemo(() => {
    if (tab === "all") return categories;
    if (tab === "footwear") return []; // handled by the coming-soon state below
    return categories.filter((c) => groupOf(c.slug) === tab);
  }, [tab, categories]);

  const featured = useMemo(() => pickFeaturedCategories(scoped, 8), [scoped]);

  // "View all" link alongside the tabs so shoppers can still jump to the full listing when they want.
  const viewAllHref = tab === "all" ? "/shop" : tab === "footwear" ? "/category/footwear" : `/${tab}`;

  return (
    <div className="relative z-10 bg-white text-black">
      {/* top tabs — now client-side filters, not links */}
      <nav aria-label="Shop by section" className="border-b border-black/[0.06]">
        <div className="container-page flex items-center">
          <div role="tablist" aria-label="Shop by section" className="flex flex-1 items-end gap-5 overflow-x-auto pt-3 sm:gap-7">
            <Tab id="all" label="ALL" active={tab === "all"} onClick={() => setTab("all")} />
            {GROUPS.map((g) => (
              <Tab key={g.id} id={g.id} label={g.name.toUpperCase()} active={tab === g.id} onClick={() => setTab(g.id as TabId)} />
            ))}
            <Tab id="footwear" label="FOOTWEAR" active={tab === "footwear"} onClick={() => setTab("footwear")} soon />
          </div>
          <div className="flex items-center gap-2 py-3 pl-3">
            <Link href={viewAllHref} className="hidden items-center gap-0.5 text-[12px] font-bold text-primary hover:underline sm:inline-flex">
              View all <ArrowRight className="size-3.5" />
            </Link>
            <Link href="/#categories" aria-label="All categories" className="grid size-9 place-items-center rounded-xl bg-black text-white">
              <Grid3x3 className="size-4" />
            </Link>
          </div>
        </div>
      </nav>

      {/* category icons rail — filtered by active tab. Footwear shows its own coming-soon card. */}
      <div className="container-page">
        {tab === "footwear" ? (
          <ComingSoonCard />
        ) : featured.length > 0 ? (
          <ul className="no-scrollbar -mx-4 flex gap-5 overflow-x-auto px-4 py-4 sm:gap-7">
            {featured.map((c) => (
              <li key={c.slug} className="shrink-0 text-center">
                <Link href={`/category/${c.slug}`} className="group inline-flex flex-col items-center gap-1.5">
                  <span className="relative grid size-[62px] place-items-center overflow-hidden rounded-full border border-black/5 bg-neutral-100 transition-transform duration-200 group-hover:scale-[1.04] sm:size-[74px]">
                    <span className="size-[88%] overflow-hidden rounded-full">
                      <ProductImage photo={c.photo} seed={c.slug} src={categoryImages?.[c.slug]} sizes="74px" rounded={false} />
                    </span>
                    {c.soon && <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-white">Soon</span>}
                  </span>
                  <span className="max-w-[72px] truncate text-[11.5px] font-semibold tracking-tight sm:text-[12.5px]">{c.name}</span>
                </Link>
              </li>
            ))}
            {/* trailing "see all in group" tile so shoppers can jump through from the rail */}
            <li className="shrink-0 text-center">
              <Link href={viewAllHref} className="group inline-flex flex-col items-center gap-1.5">
                <span className="grid size-[62px] place-items-center rounded-full border-2 border-dashed border-black/15 bg-white text-primary transition-colors group-hover:border-primary sm:size-[74px]">
                  <ArrowRight className="size-5" />
                </span>
                <span className="text-[11.5px] font-semibold tracking-tight sm:text-[12.5px]">See all</span>
              </Link>
            </li>
          </ul>
        ) : (
          <div className="py-6 text-center text-[13px] text-black/55">No categories here yet. <Link href={viewAllHref} className="font-semibold text-primary underline">Browse all products</Link></div>
        )}
      </div>

      {/* Deal Box countdown / welcome strip */}
      <DealBoxStrip dealBox={dealBox} />

      {/* Honest offer strip — single line, no wrap */}
      <div className="border-t border-black/[0.06] bg-gradient-to-r from-primary/5 via-white to-primary/5">
        <div className="container-page flex items-center justify-center gap-4 whitespace-nowrap py-2 text-center text-[11px] font-semibold text-black/70 sm:gap-6 sm:text-[12.5px]">
          <span className="inline-flex items-center gap-1.5"><Truck className="size-3.5 text-primary" /> Free delivery for members</span>
          <span aria-hidden className="text-black/20">·</span>
          <span className="inline-flex items-center gap-1.5"><Wallet className="size-3.5 text-primary" /> Cash on Delivery</span>
        </div>
      </div>
    </div>
  );
}

/** Shown in the rail area when the active tab points to a category that isn't live yet. */
function ComingSoonCard() {
  return (
    <div className="my-3 flex items-center gap-3 rounded-[16px] border border-black/[0.06] bg-gradient-to-br from-primary/[0.08] via-white to-neutral-50 p-3 sm:gap-4 sm:p-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-black text-white sm:size-12">
        <Footprints className="size-5 sm:size-[22px]" strokeWidth={1.9} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary">
          <Sparkles className="size-3" strokeWidth={2.4} /> Launching soon
        </span>
        <span className="mt-0.5 block text-[13.5px] font-black tracking-tight text-black sm:text-[14.5px]">
          Footwear is on the way
        </span>
        <span className="mt-0.5 block text-[11.5px] text-black/60">
          Sneakers, casuals and sandals from local makers — arriving shortly.
        </span>
      </span>
      <Link
        href="/category/footwear"
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-black bg-white px-3 py-1.5 text-[11.5px] font-bold text-black transition-colors hover:bg-black hover:text-white sm:text-[12.5px]"
      >
        <BellRing className="size-3.5" strokeWidth={2.2} /> Notify me
      </Link>
    </div>
  );
}

function Tab({ id, label, active, onClick, soon }: { id: string; label: string; active: boolean; onClick: () => void; soon?: boolean }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      aria-controls={`cat-rail-${id}`}
      onClick={onClick}
      className={cn(
        "relative inline-flex shrink-0 items-center gap-1 pb-3 pt-1 text-[13px] font-bold tracking-[0.08em] transition-colors sm:text-[14px]",
        active ? "text-primary" : "text-black/60 hover:text-black",
      )}
    >
      {label}
      {soon && (
        <span aria-hidden className="rounded-sm bg-black/80 px-1 py-0 text-[7.5px] font-extrabold uppercase tracking-[0.1em] text-white sm:text-[8px]">
          Soon
        </span>
      )}
      {active && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-primary" />}
    </button>
  );
}

function DealBoxStrip({ dealBox }: { dealBox: DealBoxConfig }) {
  const [st, setSt] = useState<{ live: boolean; msLeft: number } | null>(null);

  useEffect(() => {
    if (dealBox.allDay) return;
    const tick = () => setSt(magicState(dealBox));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [dealBox]);

  if (!dealBox.enabled) return null;

  const allDay = dealBox.allDay;
  const live = allDay || (st?.live ?? false);
  const msLeft = st?.msLeft ?? 0;
  const label = magicLabel(dealBox);

  const eyebrow = allDay
    ? "Welcome gift"
    : live
      ? "Deal Box · live now"
      : "Deal Box opens in";

  const headline = allDay
    ? "Open 24/7 · ₹500 welcome wallet"
    : live
      ? "Members-only deals · ends soon"
      : `Daily magic hours · ${label}`;

  const cta = allDay || !live ? "Join now" : "Shop deals";

  const countdownText = !allDay && !live && st ? clock(msLeft) : !allDay && live && st ? clock(msLeft) : null;

  return (
    <Link
      href="/#dealbox-heading"
      aria-label={`${eyebrow}: ${headline}`}
      className="flex items-center gap-2 border-t border-black/[0.06] bg-primary/[0.04] px-3 py-1.5 sm:px-4"
    >
      {allDay ? <Gift className="size-4 shrink-0 text-primary" strokeWidth={2.2} /> : live ? <Crown className="size-4 shrink-0 text-primary" strokeWidth={2.4} /> : <Clock className="size-4 shrink-0 text-primary" strokeWidth={2.2} />}

      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-black sm:text-[12.5px]">
        {countdownText ? (
          <>
            <span className="font-bold text-primary tabular">{countdownText}</span>
            <span className="ml-1 text-black/60">{live ? "left · members only" : `· opens daily ${magicLabel(dealBox)}`}</span>
          </>
        ) : (
          headline
        )}
      </span>

      <span className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-bold text-primary hover:underline">
        {cta} <ArrowRight className="size-3" strokeWidth={2.4} />
      </span>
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
