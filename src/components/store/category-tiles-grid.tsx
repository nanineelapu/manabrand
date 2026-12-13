import Link from "next/link";
import { ProductImage } from "@/components/brand/product-image";
import type { Category } from "@/types";
import { cn } from "@/lib/utils";

/** The visual category grid below the hero — matches the Ajio/Myntra pattern of a dense
 *  2-column tile strip where each tile is a photo with the category name underneath. Links
 *  go straight to /category/[slug] so shoppers can enter the aisle in one tap.
 *
 *  Order:
 *    1. Live categories (productCount > 0), newest first in taxonomy order.
 *    2. Coming-soon tiles (productCount === 0) at the end with a subtle badge.
 *
 *  The grid is a static server component so it costs nothing on hydration. */
export function CategoryTilesGrid({ categories }: { categories: Category[] }) {
  const live = categories.filter((c) => (c.productCount ?? 0) > 0);
  const soon = categories.filter((c) => (c.productCount ?? 0) === 0);
  const ordered: (Category & { soon?: boolean })[] = [
    ...live,
    ...soon.map((c) => ({ ...c, soon: true })),
  ];
  if (ordered.length === 0) return null;

  return (
    <section aria-labelledby="cat-grid-h" data-round className="bg-white">
      <div className="container-page py-5 md:py-7">
        <h2 id="cat-grid-h" className="sr-only">Shop by category</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {ordered.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/category/${c.slug}`}
                className={cn(
                  "group relative block overflow-hidden rounded-[18px] border border-black/5 bg-neutral-100 shadow-sm transition-transform duration-200 hover:scale-[1.015] sm:rounded-[22px]",
                  c.soon && "opacity-70"
                )}
              >
                <span className="relative block aspect-[4/5]">
                  <ProductImage photo={c.photo} seed={c.slug} sizes="(min-width:1024px) 20vw, 40vw" rounded={false} />
                  {/* bottom gradient so the label reads over any photo */}
                  <span aria-hidden className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  {c.soon && (
                    <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                      Soon
                    </span>
                  )}
                  <span className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 text-white sm:inset-x-3.5 sm:bottom-2.5">
                    <span className="min-w-0 truncate text-[13px] font-bold tracking-tight drop-shadow-sm sm:text-[14px]">{c.name}</span>
                    {!c.soon && c.productCount > 0 && (
                      <span className="shrink-0 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold tabular backdrop-blur-sm">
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
