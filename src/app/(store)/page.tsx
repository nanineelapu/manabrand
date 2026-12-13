import Link from "next/link";
import { CategoryTilesGrid } from "@/components/store/category-tiles-grid";
import { EcommerceHero } from "@/components/store/ecommerce-hero";
import { InstagramFollow } from "@/components/store/instagram-follow";
import { PopularCategories } from "@/components/store/popular-categories";
import { ManaDealBox } from "@/components/store/mana-deal-box";
import { WhySection } from "@/components/store/why-section";
import { SellOnMana } from "@/components/store/sell-on-mana";
import { homeMeta, pageMeta } from "@/lib/seo";
import { ArrowUpRight } from "lucide-react";
import { ProductImage } from "@/components/brand/product-image";
import { SectionHeader } from "@/components/ui/display";
import { ProductRail } from "@/components/store/product-card";
import { getHomeContent, getSiteContent } from "@/lib/cms";
import { getCategories, getDealBox, getNewArrivals, getTrending, queryProducts } from "@/lib/data";
import { getDealBoxPass } from "@/lib/actions/store";
import { GROUPS, groupOf } from "@/lib/fashion";

/** Home page metadata. Uses the hand-built SEO title that gives Google the "BRAND | Men's & Women's Fashion, Sarees..." look. */
export async function generateMetadata() {
  const site = await getSiteContent();
  const base = homeMeta();
  return pageMeta({ ...base, description: site.description?.trim() || base.description });
}

const PROMOS = [
  { title: "The Wedding Edit", text: "Silk sarees, statement jewellery and festive wear for the season of shaadis.", href: "/collections/wedding-edit", photo: "saree" },
  { title: "Street Style", text: "Shirts, denim and layers for everyday menswear — from local studios.", href: "/collections/street-style", photo: "jacket" },
] as const;

export default async function HomePage() {
  // Keep each home rail short (4 cards) so the page feels snappy and the user doesn't have to
  // scroll through long rails to reach the next section. Full catalogues live behind "View all".
  const [cats, trending, fresh, c, site, deal, pass] = await Promise.all([
    getCategories(), getTrending(4), getNewArrivals(4), getHomeContent(), getSiteContent(), getDealBox(), getDealBoxPass(),
  ]);
  const picks = (deal.productIds.length ? (await queryProducts({ ids: deal.productIds, pageSize: 12 })).items : []).slice(0, 4);
  // Build a per-category sample image lookup so the category tiles show real product photos
  // instead of the generic stock category photo. Pulls the highest-rated product per live category.
  const samples = await queryProducts({ sort: "rating", pageSize: 120 });
  const categoryImage: Record<string, string> = {};
  for (const p of samples.items) {
    if (!categoryImage[p.categorySlug] && p.images && p.images.length) categoryImage[p.categorySlug] = p.images[0];
  }
  const tile = (k: (typeof cats)[number]) => ({ name: k.name, slug: k.slug, photo: k.photo, count: k.productCount, soon: !groupOf(k.slug) && k.productCount === 0 });
  const groups = [
    ...GROUPS.map((g) => ({ title: g.title, href: `/${g.id}`, tiles: cats.filter((k) => groupOf(k.slug) === g.id).map(tile) })),
    ...cats.filter((k) => !groupOf(k.slug)).map((k) => ({ title: k.name, tiles: [tile(k)] })),
  ].filter((g) => g.tiles.length);

  return (
    <>
      <EcommerceHero slides={c.slides} categories={cats} dealBox={deal} />
      <CategoryTilesGrid categories={cats} categoryImage={categoryImage} />
      <InstagramFollow href={site.instagram} />
      <PopularCategories title={c.categoriesCardTitle} eyebrow={c.categoriesTitle} groups={groups} />
      <section aria-labelledby="tr-h" data-round className="lazy-paint bg-white">
        <div className="container-page py-12 md:py-16">
          <SectionHeader id="tr-h" eyebrow="Handpicked" title={c.trendingTitle} href="/shop" />
          <ProductRail products={trending} className="mt-7" />
        </div>
      </section>

      {/* two collection cards — edit the text, photo and link here */}
      <section aria-labelledby="col-h" data-round className="lazy-paint bg-neutral-50">
        <div className="container-page py-12 md:py-16">
          <SectionHeader id="col-h" eyebrow="Curated" title="Fashion edits" href="/collections" hrefLabel="All collections" />
          <div className="rise mt-7 grid gap-4 md:grid-cols-2 md:gap-6">
            {PROMOS.map((promo, i) => (
              <Link key={promo.title} href={promo.href} style={{ "--i": i } as React.CSSProperties} className="zoomable group relative isolate aspect-[16/10] overflow-hidden rounded-[28px] md:aspect-[16/9] md:rounded-[36px]">
                <div className="size-full" data-img><ProductImage photo={promo.photo} seed={promo.title} w={900} h={560} sizes="50vw" rounded={false} /></div>
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4 text-white md:inset-x-7 md:bottom-7">
                  <div className="min-w-0">
                    <h3 className="text-xl font-black tracking-tight md:text-2xl">{promo.title}</h3>
                    <p className="mt-1 line-clamp-2 text-[13px] text-white/85">{promo.text}</p>
                  </div>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-black group-hover:bg-primary group-hover:text-white"><ArrowUpRight className="size-[18px]" /></span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="new-h" data-round className="lazy-paint bg-white">
        <div className="container-page py-12 md:py-16">
          <SectionHeader id="new-h" eyebrow="Just in" title={c.newArrivalsTitle} href="/new" />
          <ProductRail products={fresh} className="mt-7" />
        </div>
      </section>

      {/* Mana Deal Box: Exclusive VIP membership club */}
      <div className="lazy-paint">
        <ManaDealBox config={deal} picks={picks} activePass={pass.active ? { plan: pass.plan!, expiresAt: pass.expiresAt! } : null} />
      </div>

      {/* sits right above the big "Find your next look" card (rendered by the layout) */}
      <div className="lazy-paint"><WhySection /></div>

      {/* Sell on ManaBrand — tells makers and shops they can list products, sits above the footer */}
      <div className="lazy-paint"><SellOnMana /></div>
    </>
  );
}
