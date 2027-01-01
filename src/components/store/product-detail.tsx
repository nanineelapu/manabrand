"use client";

import { NotifyMe } from "@/components/store/notify-me";
import { PricePerks } from "@/components/store/price-perks";
import { OUT_OF_AREA, inServiceArea } from "@/lib/locale";
import { DELIVERY_PROMISE } from "@/lib/delivery";
import { groupOf } from "@/lib/fashion";
import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { startRouteProgress } from "@/components/ui/route-progress";
import { Check, Clock, MapPin, Maximize2, Ruler, ShieldCheck, Truck } from "lucide-react";
import { ProductImage } from "@/components/brand/product-image";
import { Button } from "@/components/ui/button";
import { Price, Rating } from "@/components/ui/display";
import { Sheet } from "@/components/ui/sheet";
import { Field, Input } from "@/components/ui/form";
import { toast, useCart } from "@/lib/stores";
import { setBuyNow } from "@/lib/buy-now";
import { availableElsewhere, colorUnits, firstInStockColor, unitsOf } from "@/lib/stock";
import { variantName } from "@/lib/variant";
import { photoUrl } from "@/lib/images";
import { cn, discountPct, formatINR } from "@/lib/utils";
import type { Product } from "@/types";
import { SizeChart } from "./size-chart";
import { WishlistButton } from "./wishlist-button";
import { ImageViewer } from "./image-viewer";
import { ShareButton } from "./share-button";

/* -------- shared selection state between gallery & buy box -------- */
interface Sel { color: number; setColor: (i: number) => void; size: string | null; setSize: (s: string | null) => void; sizeError: boolean; setSizeError: (b: boolean) => void }
const Ctx = createContext<Sel | null>(null);
const useSel = () => { const c = useContext(Ctx); if (!c) throw new Error("outside provider"); return c; };

export function ProductSelection({ product, children }: { product: Product; children: React.ReactNode }) {
  const [color, setColor] = useState(() => firstInStockColor(product));
  const [size, setSize] = useState<string | null>(product.sizes.length === 1 ? product.sizes[0] : null);
  const [sizeError, setSizeError] = useState(false);
  // a listing card for a variant links here with ?color=Name — open the page on that colour (read after mount: the page is statically built)
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get("color");
    const i = want ? product.colors.findIndex((c) => c.name === want) : -1;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (i >= 0) setColor(i);
  }, [product.colors]);
  return <Ctx.Provider value={{ color, setColor, size, setSize, sizeError, setSizeError }}>{children}</Ctx.Provider>;
}

/* ------------------------------ Gallery ------------------------------ */
export function ProductGallery({ product }: { product: Product }) {
  const { color } = useSel();
  const [active, setActive] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);   // index of the photo open in the full-screen viewer
  const scroller = useRef<HTMLDivElement>(null);
  const scrollFrame = useRef<number | null>(null);
  const c = product.colors[color];
  const colorImages = c.images.length ? c.images : product.images;
  const views = colorImages.length ? colorImages.map((_, i) => i) : [0, 1, 2, 3];
  const hex = c.hex;
  // full-size URLs for the viewer (stock photos when nothing was uploaded)
  const fullImages = views.map((v) => colorImages[v] || photoUrl(product.photo, { seed: product.id, variant: hex, view: v, w: 1200, h: 1600 }));
  const closeViewer = (i: number) => { setViewer(null); setActive(i); scroller.current?.scrollTo({ left: i * scroller.current.clientWidth }); };

  useEffect(() => {
    setActive(0);
    const el = scroller.current;
    if (el) el.scrollTo({ left: 0, behavior: "smooth" });
  }, [color]);

  const jump = (i: number) => { setActive(i); const el = scroller.current; if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" }); };
  // Swipe fires many scroll events per frame; batch the active-dot update to once per paint instead of re-rendering on every tick.
  const onGalleryScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (scrollFrame.current !== null) return;
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = null;
      setActive(Math.round(el.scrollLeft / el.clientWidth));
    });
  };

  return (
    <div className="lg:grid lg:grid-cols-[84px_1fr] lg:gap-4">
      {/* desktop thumbs */}
      <div className="hidden flex-col gap-3 lg:flex" role="tablist" aria-label="Product images">
        {views.map((v) => (
          <button key={v} role="tab" aria-selected={active === v} aria-label={`View ${v + 1}`} onClick={() => setActive(v)}
            className={cn("aspect-[3/4] overflow-hidden rounded-lg border-2 transition-all", active === v ? "border-primary" : "border-transparent opacity-70 hover:opacity-100")}>
            <ProductImage photo={product.photo} seed={product.id} color={hex} view={v} src={colorImages[v]} />
          </button>
        ))}
      </div>

      {/* mobile: swipe · desktop: single large image */}
      <div className="relative -mx-4 md:mx-0">
        <div ref={scroller} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto lg:hidden" onScroll={onGalleryScroll}>
          {views.map((v) => (
            <div key={v} onClick={() => setViewer(v)} className="aspect-[3/4] max-h-[46vh] w-full shrink-0 cursor-zoom-in snap-center overflow-hidden bg-neutral-50 md:aspect-[3/4] md:max-h-none md:rounded-2xl">
              <ProductImage photo={product.photo} seed={product.id} color={hex} view={v} src={colorImages[v]} rounded={false} title={`${variantName(product, c.name)} — view ${v + 1}`} className="[&_img]:!object-contain" />
            </div>
          ))}
        </div>
        <div onClick={() => setViewer(active)} className="hidden aspect-[3/4] cursor-zoom-in overflow-hidden rounded-2xl bg-neutral-50 lg:block">
          <ProductImage photo={product.photo} seed={product.id} color={hex} view={active} src={colorImages[active]} title={variantName(product, c.name)} className="[&_img]:!object-contain" />
        </div>
        <div className="absolute right-3 top-3 flex flex-col gap-2 lg:right-4 lg:top-4">
          <WishlistButton productId={product.id} variant="dark" />
          <ShareButton slug={product.slug} colorName={c.name} isFirstColor={color === 0}
            title={variantName(product, c.name)} text={`${variantName(product, c.name)} — ${formatINR(c.price ?? product.price)} on ManaBrand`} />
        </div>
        <button type="button" aria-label="View photos full screen" onClick={() => setViewer(active)} className="absolute bottom-2 right-3 grid size-8 place-items-center rounded-full bg-black/60 text-white backdrop-blur-sm lg:bottom-4 lg:right-4 lg:size-10"><Maximize2 className="size-4" /></button>
        <span className="absolute bottom-2 left-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white tabular backdrop-blur-sm lg:hidden">{active + 1} / {views.length}</span>
      </div>

      {viewer !== null && <ImageViewer images={fullImages} start={viewer} title={variantName(product, c.name)} onClose={closeViewer} />}

      {/* mobile sub photos thumbnail row */}
      {views.length > 1 && (
        <div className="no-scrollbar mt-2.5 flex items-center justify-center gap-2 overflow-x-auto px-2 lg:hidden" role="tablist" aria-label="Product sub photos">
          {views.map((v) => (
            <button key={v} role="tab" aria-selected={active === v} aria-label={`View ${v + 1}`} onClick={() => jump(v)}
              className={cn("size-12 shrink-0 overflow-hidden rounded-lg border-2 bg-neutral-50 transition-all sm:size-14",
                active === v ? "border-primary scale-105 shadow-sm" : "border-line opacity-65 hover:opacity-100")}>
              <ProductImage photo={product.photo} seed={product.id} color={hex} view={v} src={colorImages[v]} className="[&_img]:!object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Buy box ------------------------------ */
export function BuyBox({ product, sellerName, sellerSlug }: { product: Product; sellerName: string; sellerSlug: string }) {
  const { color, setColor, size, setSize, sizeError, setSizeError } = useSel();
  const router = useRouter();
  const add = useCart((s) => s.add);
  const [guide, setGuide] = useState(false);
  const [pin, setPin] = useState(""); const [pinMsg, setPinMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const sizeRef = useRef<HTMLDivElement>(null);
  const [movedNote, setMovedNote] = useState<string | null>(null);
  const c = product.colors[color];
  const activePrice = c.price ?? product.price;
  const activeMrp = c.mrp ?? product.mrp;
  const off = discountPct(activePrice, activeMrp);
  const colorOut = colorUnits(product, c.name) === 0;
  const outSizes = product.sizes.filter((s) => unitsOf(product, c.name, s) === 0);
  const elsewhere = availableElsewhere(product, c.name);
  const colorsInStock = product.colors.map((col, i) => ({ col, i })).filter(({ col }) => colorUnits(product, col.name) > 0);

  /** Switching colour: the size you picked may not exist in the new colour — say so instead of silently adding the wrong thing. */
  const pickColor = (i: number) => {
    const next = product.colors[i];
    if (size && unitsOf(product, next.name, size) === 0) { setMovedNote(`${size} is sold out in ${next.name} — pick another ${product.optionLabel.toLowerCase()}`); setSize(null); }
    else setMovedNote(null);
    setColor(i);
  };

  const commit = (goCheckout: boolean) => {
    if (!size) {
      setSizeError(true);
      sizeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast.error(`Please select a ${product.optionLabel.toLowerCase()}`);
      return;
    }
    if (unitsOf(product, c.name, size) === 0) { toast.error(`${size} is sold out in ${c.name}`); return; }
    if (goCheckout) {   // Buy now: this one product only — the bag is not touched
      setBuyNow({ productId: product.id, color: c.name, size, qty: 1 });
      startRouteProgress();
      router.push("/checkout?buy=1");
      return;
    }
    add({ productId: product.id, color: c.name, size });
    toast.success("Added to your bag", { label: "View bag", href: "/cart" });
  };

  const checkPin = () => {
    if (!/^\d{6}$/.test(pin)) { setPinMsg({ ok: false, text: "Enter a valid 6-digit pincode" }); return; }
    setPinMsg(inServiceArea(pin) ? { ok: true, text: `Delivery ${DELIVERY_PROMISE} · COD available` } : { ok: false, text: OUT_OF_AREA });
  };

  const low = size ? unitsOf(product, c.name, size) : undefined;
  const optLabel = product.optionLabel === "Standard" ? "option" : product.optionLabel.toLowerCase();
  // A lone placeholder ("Free Size", "Standard", "One Size") has nothing to choose, so the picker is hidden.
  // A lone real size (jeans 32, UK 8, M …) is still shown, preselected, so shoppers can see which size it comes in.
  const hasChoice = !(product.sizes.length === 1 && /^(free size|one size|standard|default)$/i.test(product.sizes[0]));
  const showGuide = groupOf(product.categorySlug) !== null && product.optionLabel === "Size" && product.sizes.length > 1 && product.photo !== "sneaker";

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <Link href={`/sellers/${sellerSlug}`} className="text-xs font-semibold uppercase tracking-wider text-accent hover:underline sm:text-sm">{sellerName}</Link>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-xl font-semibold leading-tight tracking-tight sm:text-2xl md:text-3xl">{variantName(product, c.name)}</h1>
          {product.reviewCount > 0 && <a href="#reviews" className="shrink-0"><Rating value={product.rating} count={product.reviewCount} size="sm" className="sm:text-sm" /></a>}
          {product.badges.includes("bestseller") && <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-ink sm:text-xs">Bestseller</span>}
        </div>
        <div className="mt-2.5 sm:mt-4"><Price price={activePrice} mrp={activeMrp} size="lg" className="sm:text-2xl" /></div>
        <p className="mt-0.5 text-xs text-muted">Inclusive of all taxes{off ? ` · You save ${formatINR(activeMrp - activePrice)}` : ""}</p>
      </div>

      {/* colour — image swatches when photos exist, plain circles otherwise */}
      {product.colors.length > 1 && (
        <div>
          <p className="mb-2 text-xs font-medium sm:text-sm"><span className="font-bold text-fg">More colours:</span> <span className="font-semibold text-fg">{c.name}</span></p>
          {product.colors.some((col) => col.images.length > 0) ? (
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:gap-3 sm:overflow-visible sm:px-0" role="radiogroup" aria-label="Colour">
              {product.colors.map((col, i) => (
                <div key={col.name} className="flex shrink-0 flex-col items-center gap-1">
                  <button role="radio" aria-checked={i === color} aria-label={col.name} title={col.name} onClick={() => pickColor(i)}
                    className={cn("relative aspect-[3/4] w-14 overflow-hidden rounded-lg border-2 transition-all sm:w-16", i === color ? "border-primary shadow-sm" : "border-neutral-400 opacity-90 hover:opacity-100 hover:border-neutral-900", colorUnits(product, col.name) === 0 && "opacity-50")}>
                    <ProductImage photo={product.photo} seed={product.id} color={col.hex} src={col.images[0]} className="[&_img]:!object-cover" rounded={false} />
                    {colorUnits(product, col.name) === 0 && <span aria-hidden className="absolute inset-0 grid place-items-center bg-white/40"><span className="h-px w-[130%] -rotate-[55deg] bg-black/60" /></span>}
                  </button>
                  <span className={cn("text-[10px] leading-tight sm:text-[11px]", i === color ? "font-bold text-fg" : "font-medium text-neutral-700")}>{col.name}{col.price != null && col.price !== product.price ? ` · ₹${col.price}` : ""}</span>
                  {colorUnits(product, col.name) === 0 && <span className="-mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-danger">Sold out</span>}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5 sm:gap-3" role="radiogroup" aria-label="Colour">
              {product.colors.map((col, i) => (
                <button key={col.name} role="radio" aria-checked={i === color} aria-label={col.name} title={col.name} onClick={() => pickColor(i)}
                  className={cn("grid size-9.5 place-items-center rounded-full border-2 transition-all sm:size-11", i === color ? "border-primary" : "border-transparent hover:border-line-strong", colorUnits(product, col.name) === 0 && "opacity-50")}>
                  <span className="relative grid size-7 place-items-center overflow-hidden rounded-full border border-black/10 sm:size-8" style={{ background: col.hex }}>{i === color && <Check className="size-3.5 text-white mix-blend-difference sm:size-4" strokeWidth={3} />}{colorUnits(product, col.name) === 0 && <span aria-hidden className="absolute h-px w-[140%] -rotate-45 bg-black/70" />}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* option: size / storage / volume / pack … */}
      {hasChoice && (
        <div ref={sizeRef} className={cn("rounded-card transition-colors", sizeError && !size && "-m-2.5 bg-danger-bg p-2.5")}>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-bold sm:text-sm">Select {optLabel} {sizeError && !size && <span className="ml-1 font-normal text-danger">— required</span>}</p>
            {showGuide && <button onClick={() => setGuide(true)} className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4 sm:text-[13px]"><Ruler className="size-3.5 sm:size-4" /> Size guide</button>}
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={product.optionLabel}>
            {product.sizes.map((s) => {
              const out = unitsOf(product, c.name, s) === 0, on = size === s;
              return (
                <button key={s} role="radio" aria-checked={on} disabled={out} onClick={() => { setSize(s); setSizeError(false); setMovedNote(null); }}
                  className={cn("relative h-10 min-w-12 rounded-full border px-3.5 text-xs font-medium transition-colors sm:h-12 sm:min-w-14 sm:px-5 sm:text-sm",
                    on ? "border-primary bg-primary text-primary-fg" : "border-neutral-800 bg-card font-semibold text-fg hover:border-primary",
                    out && "cursor-not-allowed border-neutral-300 font-medium text-neutral-400 line-through hover:border-neutral-300")}>
                  {s}
                  {out && <span className="sr-only"> (out of stock in {c.name})</span>}
                </button>
              );
            })}
          </div>
          {movedNote && <p role="status" className="mt-2 text-xs font-medium text-warning sm:text-[13px]">{movedNote}</p>}
          {!colorOut && outSizes.length > 0 && <p className="mt-2 text-xs text-muted sm:text-[13px]">Sold out in {c.name}: <span className="font-medium text-fg">{outSizes.join(", ")}</span></p>}
          {elsewhere.map((e) => (
            <button key={e.name} type="button" onClick={() => pickColor(e.index)} className="mt-1 flex items-center gap-1.5 text-xs font-medium underline underline-offset-4 sm:text-[13px]">
              <span className="size-3 rounded-full border border-black/10" style={{ background: product.colors[e.index].hex }} />{e.sizes.join(", ")} available in {e.name} →
            </button>
          ))}
          {!colorOut && outSizes.length > 0 && <NotifyMe key={c.name} productId={product.id} sizes={outSizes} color={c.name} collapsed />}
          {low !== undefined && low > 0 && low <= 5 && <p className="mt-1.5 text-xs font-medium text-warning sm:text-[13px]">Only {low} left — selling fast</p>}
        </div>
      )}

      {/* delivery + best-price lines sit below the pickers, so colour and size come right after the price */}
      <PricePerks productId={product.id} price={activePrice} />

      {/* this whole colour is sold out */}
      {colorOut && (
        <div className="rounded-ctl border border-danger/30 bg-danger-bg/50 px-3.5 py-3">
          <p className="text-sm font-semibold text-danger">{c.name} is sold out</p>
          {colorsInStock.length > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted sm:text-[13px]">
              <span>Still available in:</span>
              {colorsInStock.map(({ col, i }) => (
                <button key={col.name} type="button" onClick={() => pickColor(i)} className="inline-flex items-center gap-1.5 font-medium text-fg underline underline-offset-4">
                  <span className="size-3 rounded-full border border-black/10" style={{ background: col.hex }} />{col.name}
                </button>
              ))}
            </div>
          )}
          <NotifyMe key={c.name} productId={product.id} color={c.name} />
        </div>
      )}

      {/* desktop actions (mobile uses the sticky bar) */}
      <div className="hidden gap-3 md:grid md:grid-cols-[1fr_auto]">
        <Button size="lg" onClick={() => commit(false)} disabled={colorOut} className="rounded-full">{colorOut ? "Sold out" : "Add to bag"}</Button>
        <WishlistButton productId={product.id} variant="outline" className="rounded-full" label="Wishlist" />
        <Button size="lg" variant="accent" onClick={() => commit(true)} disabled={colorOut} className="col-span-2 rounded-full">Buy now</Button>
      </div>

      {/* delivery */}
      <div className="rounded-2xl border-2 border-neutral-900 bg-card p-4 sm:rounded-3xl sm:p-5">
        <p className="mb-2.5 flex items-center gap-2 text-[15px] font-bold text-fg"><MapPin className="size-4 text-accent" /> Delivery options</p>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); checkPin(); }}>
          <Field htmlFor="pin" className="flex-1"><Input id="pin" inputMode="numeric" maxLength={6} placeholder="Pincode, e.g. 532312" value={pin} aria-label="Pincode" className="border-neutral-900 font-semibold text-fg placeholder:font-normal placeholder:text-neutral-500" onChange={(e) => { setPin(e.target.value.replace(/\D/g, "")); setPinMsg(null); }} invalid={pinMsg?.ok === false} /></Field>
          <Button type="submit" className="rounded-full !bg-neutral-950 px-6 font-bold !text-white hover:!bg-neutral-800">Check</Button>
        </form>
        {pinMsg && <p role="status" className={cn("mt-2 text-[13px] font-medium", pinMsg.ok ? "text-success" : "text-danger")}>{pinMsg.text}</p>}
        <ul className="mt-4 space-y-3 text-[14px] font-semibold text-fg">
          <li className="flex items-center gap-3"><Truck className="size-[18px] shrink-0 text-fg" /> Cash on delivery available</li>
          <li className="flex items-center gap-3"><Clock className="size-[18px] shrink-0 text-fg" /> Delivered {DELIVERY_PROMISE} · the charge depends on your area</li>
          <li className="flex items-center gap-3"><ShieldCheck className="size-[18px] shrink-0 text-fg" /> Authentic · quality-checked by ManaBrand</li>
        </ul>
      </div>

      <Sheet open={guide} onClose={() => setGuide(false)} side="dialog" title="Size guide" description="Body measurements in inches. If you’re between sizes, size up.">
        <SizeChart highlight={size ?? undefined} />
        <p className="mt-4 text-xs text-muted">Tip: measure over light clothing and keep the tape snug but not tight.</p>
      </Sheet>

      {/* Mobile sticky CTA — tab bar is hidden on product pages so these never stack */}
      <StickyCta price={activePrice} mrp={activeMrp} soldOut={colorOut} onAdd={() => commit(false)} onBuy={() => commit(true)} />
    </div>
  );
}

function StickyCta({ price, mrp, soldOut, onAdd, onBuy }: { price: number; mrp: number; soldOut: boolean; onAdd: () => void; onBuy: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/97 px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgb(26_22_19/0.06)] backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-md items-center gap-3">
        <div className="min-w-0 shrink-0">
          <p className="text-lg font-bold leading-none tabular">{formatINR(price)}</p>
          {mrp > price && <p className="mt-1 text-[13px] text-subtle line-through tabular">{formatINR(mrp)}</p>}
        </div>
        <Button onClick={onAdd} disabled={soldOut} variant="outline" className="h-12 flex-1 rounded-full text-[15px] font-bold">{soldOut ? "Sold out" : "Add to bag"}</Button>
        <Button onClick={onBuy} disabled={soldOut} variant="accent" className="h-12 flex-1 rounded-full text-[15px] font-bold">Buy now</Button>
      </div>
    </div>
  );
}
