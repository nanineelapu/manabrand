"use client";

import { NotifyMe } from "@/components/store/notify-me";
import { PricePerks } from "@/components/store/price-perks";
import { OUT_OF_AREA, inServiceArea } from "@/lib/locale";
import { groupOf } from "@/lib/fashion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { startRouteProgress } from "@/components/ui/route-progress";
import { Check, Clock, MapPin, Ruler, ShieldCheck, Truck } from "lucide-react";
import { ProductImage } from "@/components/brand/product-image";
import { Button } from "@/components/ui/button";
import { Price, Rating } from "@/components/ui/display";
import { Sheet } from "@/components/ui/sheet";
import { Field, Input } from "@/components/ui/form";
import { toast, useCart } from "@/lib/stores";
import { setBuyNow } from "@/lib/buy-now";
import { cn, discountPct, formatINR } from "@/lib/utils";
import type { Product } from "@/types";
import { SizeChart } from "./size-chart";
import { WishlistButton } from "./wishlist-button";

/* -------- shared selection state between gallery & buy box -------- */
interface Sel { color: number; setColor: (i: number) => void; size: string | null; setSize: (s: string | null) => void; sizeError: boolean; setSizeError: (b: boolean) => void }
const Ctx = createContext<Sel | null>(null);
const useSel = () => { const c = useContext(Ctx); if (!c) throw new Error("outside provider"); return c; };

export function ProductSelection({ product, children }: { product: Product; children: React.ReactNode }) {
  const [color, setColor] = useState(0);
  const [size, setSize] = useState<string | null>(product.sizes.length === 1 ? product.sizes[0] : null);
  const [sizeError, setSizeError] = useState(false);
  return <Ctx.Provider value={{ color, setColor, size, setSize, sizeError, setSizeError }}>{children}</Ctx.Provider>;
}

/* ------------------------------ Gallery ------------------------------ */
export function ProductGallery({ product }: { product: Product }) {
  const { color } = useSel();
  const [active, setActive] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const scrollFrame = useRef<number | null>(null);
  const c = product.colors[color];
  const colorImages = c.images.length ? c.images : product.images;
  const views = colorImages.length ? colorImages.map((_, i) => i) : [0, 1, 2, 3];
  const hex = c.hex;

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
            className={cn("aspect-[3/4] overflow-hidden rounded-xl border-2 transition-all", active === v ? "border-primary" : "border-transparent opacity-70 hover:opacity-100")}>
            <ProductImage photo={product.photo} seed={product.id} color={hex} view={v} src={colorImages[v]} />
          </button>
        ))}
      </div>

      {/* mobile: swipe · desktop: single large image */}
      <div className="relative -mx-4 md:mx-0">
        <div ref={scroller} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto lg:hidden" onScroll={onGalleryScroll}>
          {views.map((v) => (
            <div key={v} className="aspect-[3/4] max-h-[46vh] w-full shrink-0 snap-center overflow-hidden bg-neutral-50 md:aspect-[3/4] md:max-h-none md:rounded-3xl">
              <ProductImage photo={product.photo} seed={product.id} color={hex} view={v} src={colorImages[v]} rounded={false} title={`${product.name} — view ${v + 1}`} className="[&_img]:!object-contain" />
            </div>
          ))}
        </div>
        <div className="hidden aspect-[3/4] overflow-hidden rounded-3xl bg-neutral-50 lg:block">
          <ProductImage photo={product.photo} seed={product.id} color={hex} view={active} src={colorImages[active]} title={product.name} className="[&_img]:!object-contain" />
        </div>
        <div className="absolute right-3 top-3 flex gap-2 lg:right-4 lg:top-4">
          <WishlistButton productId={product.id} className="size-10 sm:size-11" />
        </div>
        <span className="absolute bottom-2 left-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white tabular backdrop-blur-sm lg:hidden">{active + 1} / {views.length}</span>
      </div>

      {/* mobile sub photos thumbnail row */}
      {views.length > 1 && (
        <div className="no-scrollbar mt-2.5 flex items-center justify-center gap-2 overflow-x-auto px-2 lg:hidden" role="tablist" aria-label="Product sub photos">
          {views.map((v) => (
            <button key={v} role="tab" aria-selected={active === v} aria-label={`View ${v + 1}`} onClick={() => jump(v)}
              className={cn("size-12 shrink-0 overflow-hidden rounded-xl border-2 bg-neutral-50 transition-all sm:size-14",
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
  const c = product.colors[color];
  const activePrice = c.price ?? product.price;
  const activeMrp = c.mrp ?? product.mrp;
  const off = discountPct(activePrice, activeMrp);

  const commit = (goCheckout: boolean) => {
    if (!size) {
      setSizeError(true);
      sizeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast.error(`Please select a ${product.optionLabel.toLowerCase()}`);
      return;
    }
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
    setPinMsg(inServiceArea(pin) ? { ok: true, text: "Delivery within 48 hours · COD available" } : { ok: false, text: OUT_OF_AREA });
  };

  const low = size ? product.stock[size] : undefined;
  const optLabel = product.optionLabel === "Standard" ? "option" : product.optionLabel.toLowerCase();
  const hasChoice = !(product.sizes.length === 1);
  const showGuide = groupOf(product.categorySlug) !== null && product.optionLabel === "Size" && product.sizes.length > 1 && product.photo !== "sneaker";

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <Link href={`/sellers/${sellerSlug}`} className="text-xs font-semibold uppercase tracking-wider text-accent hover:underline sm:text-sm">{sellerName}</Link>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-xl font-semibold leading-tight tracking-tight sm:text-2xl md:text-3xl">{product.name}</h1>
          {product.reviewCount > 0 && <a href="#reviews" className="shrink-0"><Rating value={product.rating} count={product.reviewCount} size="sm" className="sm:text-sm" /></a>}
          {product.badges.includes("bestseller") && <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-ink sm:text-xs">Bestseller</span>}
        </div>
        <div className="mt-2.5 sm:mt-4"><Price price={activePrice} mrp={activeMrp} size="lg" className="sm:text-2xl" /></div>
        <p className="mt-0.5 text-xs text-muted">Inclusive of all taxes{off ? ` · You save ${formatINR(activeMrp - activePrice)}` : ""}</p>
        <PricePerks productId={product.id} price={activePrice} />
      </div>

      {/* colour — image swatches when photos exist, plain circles otherwise */}
      {product.colors.length > 1 && (
        <div>
          <p className="mb-2 text-xs font-medium sm:text-sm"><span className="font-semibold text-fg">More colours:</span> <span className="text-muted">{c.name}</span></p>
          {product.colors.some((col) => col.images.length > 0) ? (
            <div className="flex flex-wrap gap-2 sm:gap-3" role="radiogroup" aria-label="Colour">
              {product.colors.map((col, i) => (
                <div key={col.name} className="flex flex-col items-center gap-1">
                  <button role="radio" aria-checked={i === color} aria-label={col.name} title={col.name} onClick={() => { setColor(i); }}
                    className={cn("relative aspect-[3/4] w-14 overflow-hidden rounded-lg border-2 transition-all sm:w-16", i === color ? "border-primary shadow-sm" : "border-line opacity-75 hover:opacity-100 hover:border-line-strong")}>
                    <ProductImage photo={product.photo} seed={product.id} color={col.hex} src={col.images[0]} className="[&_img]:!object-cover" rounded={false} />
                  </button>
                  <span className={cn("text-[10px] leading-tight sm:text-[11px]", i === color ? "font-semibold text-fg" : "text-muted")}>{col.name}{col.price != null && col.price !== product.price ? ` · ₹${col.price}` : ""}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5 sm:gap-3" role="radiogroup" aria-label="Colour">
              {product.colors.map((col, i) => (
                <button key={col.name} role="radio" aria-checked={i === color} aria-label={col.name} title={col.name} onClick={() => setColor(i)}
                  className={cn("grid size-9.5 place-items-center rounded-full border-2 transition-all sm:size-11", i === color ? "border-primary" : "border-transparent hover:border-line-strong")}>
                  <span className="grid size-7 place-items-center rounded-full border border-black/10 sm:size-8" style={{ background: col.hex }}>{i === color && <Check className="size-3.5 text-white mix-blend-difference sm:size-4" strokeWidth={3} />}</span>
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
            <p className="text-xs font-semibold sm:text-sm">Select {optLabel} {sizeError && !size && <span className="ml-1 font-normal text-danger">— required</span>}</p>
            {showGuide && <button onClick={() => setGuide(true)} className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4 sm:text-[13px]"><Ruler className="size-3.5 sm:size-4" /> Size guide</button>}
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={product.optionLabel}>
            {product.sizes.map((s) => {
              const out = product.stock[s] === 0, on = size === s;
              return (
                <button key={s} role="radio" aria-checked={on} disabled={out} onClick={() => { setSize(s); setSizeError(false); }}
                  className={cn("relative h-10 min-w-12 rounded-full border px-3.5 text-xs font-medium transition-colors sm:h-12 sm:min-w-14 sm:px-5 sm:text-sm",
                    on ? "border-primary bg-primary text-primary-fg" : "border-line-strong bg-card hover:border-primary",
                    out && "cursor-not-allowed border-line text-subtle line-through hover:border-line")}>
                  {s}
                  {out && <span className="sr-only"> (out of stock)</span>}
                </button>
              );
            })}
          </div>
          {product.sizes.every((s) => product.stock[s] === 0)
            ? <NotifyMe productId={product.id} />
            : product.sizes.some((s) => product.stock[s] === 0) && <NotifyMe productId={product.id} sizes={product.sizes.filter((s) => product.stock[s] === 0)} collapsed />}
          {low !== undefined && low > 0 && low <= 5 && <p className="mt-1.5 text-xs font-medium text-warning sm:text-[13px]">Only {low} left — selling fast</p>}
        </div>
      )}

      {/* desktop actions (mobile uses the sticky bar) */}
      <div className="hidden gap-3 md:grid md:grid-cols-[1fr_auto]">
        <Button size="lg" onClick={() => commit(false)} className="rounded-full">Add to bag</Button>
        <WishlistButton productId={product.id} variant="outline" className="rounded-full" label="Wishlist" />
        <Button size="lg" variant="accent" onClick={() => commit(true)} className="col-span-2 rounded-full">Buy now</Button>
      </div>

      {/* delivery */}
      <div className="rounded-2xl border border-line bg-card p-4 sm:rounded-3xl sm:p-5">
        <p className="mb-2.5 flex items-center gap-2 text-sm font-semibold"><MapPin className="size-4 text-accent" /> Delivery options</p>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); checkPin(); }}>
          <Field htmlFor="pin" className="flex-1"><Input id="pin" inputMode="numeric" maxLength={6} placeholder="Pincode, e.g. 532312" value={pin} aria-label="Pincode" onChange={(e) => { setPin(e.target.value.replace(/\D/g, "")); setPinMsg(null); }} invalid={pinMsg?.ok === false} /></Field>
          <Button type="submit" variant="outline" className="rounded-full">Check</Button>
        </form>
        {pinMsg && <p role="status" className={cn("mt-2 text-[13px] font-medium", pinMsg.ok ? "text-success" : "text-danger")}>{pinMsg.text}</p>}
        <ul className="mt-4 space-y-3 text-[13px] text-muted">
          <li className="flex items-center gap-3"><Truck className="size-[18px] shrink-0 text-fg" /> Cash on delivery available</li>
          <li className="flex items-center gap-3"><Clock className="size-[18px] shrink-0 text-fg" /> Delivered within 48 hours</li>
          <li className="flex items-center gap-3"><ShieldCheck className="size-[18px] shrink-0 text-fg" /> Authentic · quality-checked by ManaBrand</li>
        </ul>
      </div>

      <Sheet open={guide} onClose={() => setGuide(false)} side="dialog" title="Size guide" description="Body measurements in inches. If you’re between sizes, size up.">
        <SizeChart highlight={size ?? undefined} />
        <p className="mt-4 text-xs text-muted">Tip: measure over light clothing and keep the tape snug but not tight.</p>
      </Sheet>

      {/* Mobile sticky CTA — tab bar is hidden on product pages so these never stack */}
      <StickyCta price={activePrice} mrp={activeMrp} onAdd={() => commit(false)} onBuy={() => commit(true)} />
    </div>
  );
}

function StickyCta({ price, mrp, onAdd, onBuy }: { price: number; mrp: number; onAdd: () => void; onBuy: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/97 px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgb(26_22_19/0.06)] backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-md items-center gap-3">
        <div className="min-w-0 shrink-0">
          <p className="text-lg font-bold leading-none tabular">{formatINR(price)}</p>
          {mrp > price && <p className="mt-1 text-[13px] text-subtle line-through tabular">{formatINR(mrp)}</p>}
        </div>
        <Button onClick={onAdd} variant="outline" className="h-12 flex-1 rounded-full text-[15px] font-bold">Add to bag</Button>
        <Button onClick={onBuy} variant="accent" className="h-12 flex-1 rounded-full text-[15px] font-bold">Buy now</Button>
      </div>
    </div>
  );
}
