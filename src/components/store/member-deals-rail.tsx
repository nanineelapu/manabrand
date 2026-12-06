import Link from "next/link";
import { ArrowRight, Crown, Star } from "lucide-react";
import { ProductImage } from "@/components/brand/product-image";
import { SectionHeader } from "@/components/ui/display";
import { cn, formatINR } from "@/lib/utils";
import type { Product } from "@/types";

/** Members-only 50% off rail. Admin picks the products in Admin → Deal Box.
 *  - Members (active pass) see the discounted price as the primary price
 *  - Non-members see the regular price and a soft "Members get X% off" hint
 *  Clicking a card goes to the product page; a "View all" CTA opens /deal-box-deals. */
export function MemberDealsRail({ products, discountPct, isMember }: { products: Product[]; discountPct: number; isMember: boolean }) {
  if (!products.length) return null;

  return (
    <section aria-labelledby="member-deals-h" data-round className="bg-gradient-to-b from-primary/5 to-white">
      <div className="container-page py-12 md:py-16">
        <SectionHeader
          id="member-deals-h"
          eyebrow="Deal Box members only"
          title={`Members get ${discountPct}% off`}
          subtitle={isMember ? "Your pass unlocks the prices below — added automatically at checkout." : `Join the Mana Deal Box to unlock ${discountPct}% off these picks.`}
          href="/deal-box-deals"
          hrefLabel="View all"
        />

        <div className="no-scrollbar snap-row -mx-4 mt-7 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible">
          {products.slice(0, 8).map((p, i) => <MemberCard key={p.id} product={p} discountPct={discountPct} isMember={isMember} style={{ "--i": i } as React.CSSProperties} />)}
        </div>

        <div className="mt-7 flex justify-center">
          <Link href="/deal-box-deals" className="inline-flex h-12 items-center gap-2 rounded-full border border-primary bg-white px-6 text-[14px] font-bold text-primary hover:bg-primary hover:text-white">
            View all {products.length > 8 ? `${products.length} ` : ""}member deals <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function MemberCard({ product: p, discountPct, isMember, style }: { product: Product; discountPct: number; isMember: boolean; style?: React.CSSProperties }) {
  const memberPrice = Math.max(1, Math.round(p.price * (1 - discountPct / 100)));
  const left = Object.values(p.stock).reduce((a, b) => a + b, 0);
  const soldOut = left === 0;
  return (
    <article style={style} data-round className="group relative w-[46vw] max-w-[230px] shrink-0 md:w-[30vw] lg:w-auto lg:max-w-none">
      <Link href={`/product/${p.slug}`} className="block" aria-label={`${p.name}, members pay ${memberPrice} rupees`}>
        <div className="relative aspect-[4/5] overflow-hidden rounded-[22px] bg-neutral-100 md:rounded-[26px]">
          <div className="size-full transition-transform duration-500 ease-out group-hover:scale-[1.05]">
            <ProductImage photo={p.photo} seed={p.id} color={p.colors[0].hex} src={p.images?.[0]} rounded={false} title={p.name} />
          </div>
          {soldOut && <span className="absolute inset-0 grid place-items-center bg-white/65"><span className="rounded-full bg-black px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-white">Sold out</span></span>}
          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[11px] font-black text-white"><Crown className="size-3" strokeWidth={2.6} /> {discountPct}% OFF</span>
        </div>
        <div className="px-1 pt-3">
          <h3 className="line-clamp-1 text-[14px] font-semibold leading-snug">{p.name}</h3>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="flex items-baseline gap-1.5 tabular">
              <span className={cn("text-[15px] font-bold", isMember ? "text-primary" : "text-fg")}>{formatINR(memberPrice)}</span>
              <span className="text-xs text-subtle line-through">{formatINR(p.price)}</span>
            </p>
            <span className="inline-flex items-center gap-0.5 text-xs font-medium text-muted tabular"><Star className="size-3 fill-gold-500 text-gold-500" />{p.rating.toFixed(1)}</span>
          </div>
          <p className={cn("mt-1 text-[11px] font-semibold", isMember ? "text-primary" : "text-muted")}>
            {isMember ? "Your member price" : "Members only"}
          </p>
        </div>
      </Link>
    </article>
  );
}
