import Link from "@/components/ui/link";
import { Star } from "lucide-react";
import { ProductImage } from "@/components/brand/product-image";
import { WishlistButton } from "./wishlist-button";
import { QuickView } from "./quick-view";
import { cn, discountPct, formatINR } from "@/lib/utils";
import { cardKey } from "@/lib/variant";
import type { Product } from "@/types";

export function ProductCard({ product: p, className, priority, style }: { product: Product; className?: string; priority?: boolean; style?: React.CSSProperties }) {
  const off = discountPct(p.price, p.mrp);
  const left = Object.values(p.stock).reduce((a, b) => a + b, 0);
  const soldOut = left === 0;
  const tag = p.badges.includes("new") ? "New" : null;
  return (
    <article style={style} data-round className={cn("group relative", className)}>
      <Link href={`/product/${p.slug}${p.variant ? `?color=${encodeURIComponent(p.variant)}` : ""}`} prefetch={false} className="block" aria-label={`${p.name}, ${p.price} rupees`}>
        <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-neutral-100 md:rounded-xl">
          <div className="size-full transition-transform duration-500 ease-out group-hover:scale-[1.05]">
            <ProductImage photo={p.photo} seed={p.id} color={p.colors[0].hex} src={p.colors[0].images?.[0] ?? p.images?.[0]} rounded={false} title={p.name} priority={priority} />
          </div>
          {soldOut && <span className="absolute inset-0 grid place-items-center bg-white/65"><span className="rounded-full bg-black px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-white">Sold out</span></span>}
          {!soldOut && left <= 3 && <span className="absolute bottom-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-warning shadow-sm">Only {left} left</span>}
          {tag && !soldOut && <span className="absolute left-2 top-2 rounded-md bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">{tag}</span>}
          {p.rating > 0 && p.reviewCount > 0 && !soldOut && (
            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded bg-white/95 px-1.5 py-0.5 text-[11px] font-semibold text-fg shadow-sm tabular">
              {p.rating.toFixed(1)} <Star className="size-2.5 fill-success text-success" /> <span className="h-3 w-px bg-line-strong" /> <span className="font-medium text-muted">{p.reviewCount}</span>
            </span>
          )}
        </div>
        <div className="px-0.5 pt-2">
          {p.subcategory && <p className="line-clamp-1 text-[12px] font-semibold uppercase tracking-wide text-muted">{p.subcategory}</p>}
          <h3 className="mt-0.5 line-clamp-1 text-[13px] leading-snug text-muted md:text-[14px]">{p.name}</h3>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 tabular">
            <span className="text-[14px] font-bold md:text-[15px]">{formatINR(p.price)}</span>
            {off > 0 && <span className="text-xs text-subtle line-through">{formatINR(p.mrp)}</span>}
            {off > 0 && <span className="text-xs font-semibold text-success">{off}% OFF</span>}
          </p>
        </div>
      </Link>
      <WishlistButton productId={p.id} className="absolute right-1.5 top-1.5 !size-8 md:right-2 md:top-2 md:!size-10" />
      {!soldOut && <QuickView product={p} />}
    </article>
  );
}

/** Horizontally scrolling rail on mobile (peek of next card), grid on lg. */
export function ProductRail({ products, className, cols = 4 }: { products: Product[]; className?: string; cols?: 3 | 4 | 5 }) {
  const lg = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" }[cols];
  return (
    <div className={cn(" no-scrollbar snap-row -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 lg:grid lg:gap-5 lg:overflow-visible", lg, className)}>
      {products.map((p, i) => <ProductCard key={cardKey(p)} product={p} style={{ "--i": i } as React.CSSProperties} className="w-[46vw] max-w-[230px] shrink-0 md:w-[30vw] lg:w-auto lg:max-w-none" />)}
    </div>
  );
}

export function ProductGrid({ products, className }: { products: Product[]; className?: string }) {
  return (
    <div className={cn(" grid grid-cols-2 gap-x-2.5 gap-y-5 md:grid-cols-3 md:gap-x-5 md:gap-y-8 xl:grid-cols-4", className)}>
      {products.map((p, i) => <div key={cardKey(p)} style={{ "--i": i } as React.CSSProperties}><ProductCard product={p} priority={i < 4} /></div>)}
    </div>
  );
}
