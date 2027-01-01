import Link from "@/components/ui/link";
import { CuratedEditsGrid } from "@/components/store/curated-edits-grid";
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
import { getCategories, getDealBox, getNewArrivals, getPromoConfig, getTrending, queryProducts } from "@/lib/data";
import { PromoPopup } from "@/components/store/promo-popup";
import { getDealBoxPass } from "@/lib/actions/store";
import { GROUPS, groupOf } from "@/lib/fashion";

/** Home page metadata. Uses the hand-built SEO title that gives Google the "BRAND | Men's & Women's Fashion, Sarees..." look. */
export async function generateMetadata() {
  const site = await getSiteContent();
  const base = homeMeta();
  return pageMeta({ ...base, description: site.description?.trim() || base.description });
}


export default async function HomePage() {
  // Keep each home rail short (4 cards) so the page feels snappy and the user doesn't have to
  // scroll through long rails to reach the next section. Full catalogues live behind "View all".
  const [cats, trending, fresh, c, site, deal, pass, promo] = await Promise.all([
    getCategories(), getTrending(4), getNewArrivals(4), getHomeContent(), getSiteContent(), getDealBox(), getDealBoxPass(), getPromoConfig(),
  ]);
  // real photos of the newest products, shown in the sale popup when the admin has not uploaded a popup photo
  const popupPhotos = [...new Set([...fresh, ...trending].map((p) => p.colors[0]?.images?.[0] ?? p.images?.[0]).filter((u): u is string => !!u))].slice(0, 3);
  const picks = (deal.productIds.length ? (await queryProducts({ ids: deal.productIds, pageSize: 12 })).items : []).slice(0, 4);
  // Rating-sorted catalogue sample — feeds CuratedEditsGrid's edit tiles with real product photos.
  const samples = await queryProducts({ sort: "rating", pageSize: 120 });
  const catImg = Object.fromEntries((c.categoryImages ?? []).filter((x) => x.slug && x.image).map((x) => [x.slug, x.image]));
  const tile = (k: (typeof cats)[number]) => ({ name: k.name, slug: k.slug, photo: k.photo, src: catImg[k.slug], count: k.productCount, soon: !groupOf(k.slug) && k.productCount === 0 });
  const groups = [
    ...GROUPS.map((g) => ({ title: g.title, href: `/${g.id}`, tiles: cats.filter((k) => groupOf(k.slug) === g.id).map(tile) })),
    ...cats.filter((k) => !groupOf(k.slug)).map((k) => ({ title: k.name, tiles: [tile(k)] })),
  ].filter((g) => g.tiles.length);

  return (
    <>
      <PromoPopup promo={promo} photos={popupPhotos} />
      <EcommerceHero slides={c.slides} categories={cats} dealBox={deal} categoryImages={catImg} />
      <CuratedEditsGrid products={samples.items} tiles={c.editTiles} eyebrow={c.editsEyebrow} title={c.editsTitle} />
      <InstagramFollow href={site.instagram} />
      <PopularCategories title={c.categoriesCardTitle} eyebrow={c.categoriesTitle} groups={groups} />
      <section aria-labelledby="tr-h" data-round className="lazy-paint bg-white">
        <div className="container-page py-12 md:py-16">
          <SectionHeader id="tr-h" eyebrow="Handpicked" title={c.trendingTitle} href="/shop" rule />
          <ProductRail products={trending} className="mt-7" />
        </div>
      </section>

      {/* two collection cards — managed from Sanity → Home Page → Collection cards */}
      <section aria-labelledby="col-h" data-round className="lazy-paint bg-neutral-50">
        <div className="container-page py-12 md:py-16">
          <SectionHeader id="col-h" eyebrow={c.promoEyebrow} title={c.promoTitle} href="/collections" hrefLabel="All collections" rule />
          <div className="rise mt-7 grid gap-4 md:grid-cols-2 md:gap-6">
            {c.promoCards.map((promo, i) => (
              <Link key={promo.title} href={promo.href} style={{ "--i": i } as React.CSSProperties} className="zoomable group relative isolate aspect-[16/10] overflow-hidden rounded-[28px] md:aspect-[16/9] md:rounded-[36px]">
                <div className="size-full" data-img><ProductImage photo={promo.photo as never} seed={promo.title} src={promo.image} w={900} h={560} sizes="50vw" rounded={false} /></div>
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
          <SectionHeader id="new-h" eyebrow="Just in" title={c.newArrivalsTitle} href="/new" rule />
          <ProductRail products={fresh} className="mt-7" />
        </div>
      </section>

      {/* Mana Deal Box: Exclusive VIP membership club */}
      <div className="lazy-paint">
        <ManaDealBox config={deal} picks={picks} activePass={pass.active ? { plan: pass.plan!, expiresAt: pass.expiresAt! } : null} />
      </div>

      {/* sits right above the big "Find your next look" card (rendered by the layout) */}
      <div className="lazy-paint"><WhySection eyebrow={c.whyEyebrow} title={c.whyTitle} titleHighlight={c.whyTitleHighlight} cards={c.whyCards} /></div>

      {/* Sell on ManaBrand — tells makers and shops they can list products, sits above the footer */}
      <div className="lazy-paint"><SellOnMana eyebrow={c.sellEyebrow} title={c.sellTitle} titleHighlight={c.sellTitleHighlight} description={c.sellDescription} /></div>
    </>
  );
}
