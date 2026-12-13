import Link from "next/link";
import { ProductImage } from "@/components/brand/product-image";
import type { Category } from "@/types";
import { cn } from "@/lib/utils";

/** Compact category grid below the hero. 3-col on phones so tiles feel like Myntra/Ajio's
 *  category strip rather than giant banner cards; 4-col on sm, 6-col on lg.
 *
 *  Each tile prefers a real product photo (from `categoryImage`) over the generic stock photo
 *  so shoppers see actual merchandise. Falls back to the stock category photo for categories
 *  that have no product rows yet (coming-soon etc.).
 *
 *  Order:
 *    1. Live categories (productCount > 0), newest first in taxonomy order.
 *    2. Coming-soon tiles (productCount === 0) at the end with a subtle badge.
 *
 *  Server component, zero hydration cost. */
export function CategoryTilesGrid({ categories, categoryImage }: { categories: Category[]; categoryImage?: Record<string, string> }) {
  const live = categories.filter((c) => (c.productCount ?? 0) > 0);
  const soon = categories.filter((c) => (c.productCount ?? 0) === 0);
  const ordered: (Category & { soon?: boolean })[] = [
    ...live,
    ...soon.map((c) => ({ ...c, soon: true })),
  ];
  if (ordered.length === 0) return null;

  return (
    <section aria-labelledby="cat-grid-h" data-round className="bg-white">
      <div className="container-page py-4 md:py-6">
        <h2 id="cat-grid-h" className="sr-only">Shop by category</h2>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
          {ordered.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/category/${c.slug}`}
                className={cn(
                  "group relative block overflow-hidden rounded-[14px] border border-black/5 bg-neutral-100 transition-transform duration-200 hover:scale-[1.015] sm:rounded-[16px]",
                  c.soon && "opacity-70"
                )}
              >
                <span className="relative block aspect-[4/5]">
                  <ProductImage
                    photo={c.photo}
                    seed={c.slug}
                    src={categoryImage?.[c.slug]}
                    sizes="(min-width:1024px) 15vw, 32vw"
                    rounded={false}
                  />
                  {/* bottom gradient so the label reads over any photo */}
                  <span aria-hidden className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  {c.soon && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-black/70 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-white">
                      Soon
                    </span>
                  )}
                  <span className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1 text-white sm:inset-x-2 sm:bottom-2">
                    <span className="min-w-0 truncate text-[11px] font-bold tracking-tight drop-shadow-sm sm:text-[12.5px]">{c.name}</span>
                    {!c.soon && c.productCount > 0 && (
                      <span className="shrink-0 rounded-full bg-white/20 px-1 py-0 text-[9px] font-semibold tabular backdrop-blur-sm">
                        {c.productCount}
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
