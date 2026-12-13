import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProductImage } from "@/components/brand/product-image";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

/** Curated "edits" strip under the hero — Myntra/Ajio style.
 *  Six themed tiles, each with its own big label, a short tagline and a real product photo
 *  behind it. Every tile links to a real filter on /shop so the destination actually shows
 *  the merchandise promised on the tile.
 *
 *  Layout: 2 cols on phones (dense), 3 on sm, 6 on lg.
 *  Server component — no hydration cost. */
interface Edit {
  key: string;
  eyebrow: string;
  title: string;
  href: string;
  tone: string;
  /** pick: how to find a representative product from the catalogue for this tile's photo */
  pick: (products: Product[]) => Product | undefined;
}

const EDITS: Edit[] = [
  {
    key: "new-in",
    eyebrow: "Just In",
    title: "New Drops",
    href: "/new",
    tone: "from-[#1a1a2e] to-[#0f0f1f]",
    pick: (ps) => [...ps].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0],
  },
  {
    key: "under-999",
    eyebrow: "Steal of the Day",
    title: "Under ₹999",
    href: "/shop?max=999&sort=price-asc",
    tone: "from-[#c01865] to-[#7a0c3e]",
    pick: (ps) => [...ps].filter((p) => p.price < 1000 && p.price > 0).sort((a, b) => b.rating - a.rating)[0],
  },
  {
    key: "trending",
    eyebrow: "Hot Now",
    title: "Trending",
    href: "/shop?sort=rating",
    tone: "from-[#e0247a] to-[#c01865]",
    pick: (ps) => [...ps].sort((a, b) => b.sold - a.sold)[0],
  },
  {
    key: "best-sellers",
    eyebrow: "Shoppers' Choice",
    title: "Best Sellers",
    href: "/shop?sort=rating&rating=4",
    tone: "from-[#0f766e] to-[#064e3b]",
    pick: (ps) => [...ps].filter((p) => p.badges?.includes("bestseller")).sort((a, b) => b.rating - a.rating)[0]
           ?? [...ps].sort((a, b) => b.rating - a.rating)[0],
  },
  {
    key: "deal-of-day",
    eyebrow: "Save Big",
    title: "Big Discounts",
    href: "/shop?discount=20&sort=discount",
    tone: "from-[#b45309] to-[#78350f]",
    pick: (ps) => [...ps].filter((p) => p.mrp > p.price).sort((a, b) => (b.mrp - b.price) / b.mrp - (a.mrp - a.price) / a.mrp)[0],
  },
  {
    key: "weekend-vibes",
    eyebrow: "Weekend Picks",
    title: "Weekend Vibes",
    href: "/shop?sort=new",
    tone: "from-[#581c87] to-[#3b0764]",
    pick: (ps) => [...ps].filter((p) => p.rating >= 4).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0]
           ?? [...ps].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0],
  },
];

export function CuratedEditsGrid({ products }: { products: Product[] }) {
  if (!products.length) return null;

  return (
    <section aria-labelledby="edits-h" data-round className="bg-white">
      <div className="container-page py-4 md:py-6">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.28em] text-primary">Curated</p>
            <h2 id="edits-h" className="mt-1 text-[18px] font-black tracking-tight sm:text-[20px]">Today&rsquo;s Edits</h2>
          </div>
          <Link href="/shop" className="inline-flex items-center gap-0.5 text-[12px] font-bold text-primary hover:underline">
            Shop all <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6">
          {EDITS.map((e, i) => {
            const sample = e.pick(products);
            return (
              <li key={e.key} style={{ "--i": i } as React.CSSProperties} className="rise">
                <Link
                  href={e.href}
                  className="group relative block overflow-hidden rounded-[14px] border border-black/5 transition-transform duration-200 hover:scale-[1.02] sm:rounded-[16px]"
                >
                  <span className="relative block aspect-[4/5]">
                    {/* photo */}
                    {sample ? (
                      <ProductImage
                        photo={sample.photo}
                        seed={sample.id}
                        src={sample.images?.[0]}
                        color={sample.colors?.[0]?.hex}
                        sizes="(min-width:1024px) 15vw, 48vw"
                        rounded={false}
                      />
                    ) : (
                      <span aria-hidden className={cn("absolute inset-0 bg-gradient-to-br", e.tone)} />
                    )}
                    {/* dark gradient scrim so the labels read over any photo */}
                    <span aria-hidden className={cn("absolute inset-0 bg-gradient-to-t opacity-80", e.tone)} />
                    <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" />

                    {/* top-right arrow pill */}
                    <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-white/90 text-black transition-colors group-hover:bg-primary group-hover:text-white sm:right-2 sm:top-2 sm:size-7">
                      <ArrowUpRight className="size-3.5" />
                    </span>

                    {/* text block */}
                    <span className="absolute inset-x-1.5 bottom-1.5 flex flex-col items-start gap-0.5 text-white sm:inset-x-2 sm:bottom-2">
                      <span className="rounded-sm bg-white/15 px-1 py-0 text-[8px] font-bold uppercase tracking-[0.1em] backdrop-blur-sm sm:text-[9px]">
                        {e.eyebrow}
                      </span>
                      <span className="text-[12px] font-black leading-tight tracking-tight drop-shadow-md sm:text-[13.5px]">
                        {e.title}
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
