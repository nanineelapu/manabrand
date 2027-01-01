import Link from "@/components/ui/link";
import { LayoutGrid, SearchX, Tag } from "lucide-react";
import { cn } from "@/lib/utils";
import { Breadcrumb, EmptyState, Pagination } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { ActiveFilters, FilterSheetButton, FilterSidebar, SortSelect } from "@/components/store/filters";
import { ProductGrid } from "@/components/store/product-card";
import { MoreProducts } from "@/components/store/more-products";
import { SORTS, queryProducts, type ProductQuery } from "@/lib/data";

/** Shared listing shell: header → toolbar (sort/filter) → chips → sidebar + grid. More products load on the same page as you scroll (no page numbers). */
export async function ListingView({
  title, subtitle, query, basePath, crumbs, subs, hero, searchParams, hideSubFilter,
}: {
  title: string; subtitle?: string; query: ProductQuery; basePath: string;
  crumbs: { label: string; href?: string }[]; subs?: string[]; hero?: React.ReactNode;
  searchParams: Record<string, string | string[] | undefined>; hideSubFilter?: boolean;
}) {
  const { items, total, page, pages, facets } = await queryProducts(query);
  const hrefFor = (p: number) => {
    const sp = new URLSearchParams();
    Object.entries(searchParams).forEach(([k, v]) => { if (v && k !== "page") sp.set(k, Array.isArray(v) ? v[0] : v); });
    if (p > 1) sp.set("page", String(p));
    const s = sp.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  return (
    <div className="container-page pb-6 pt-2 md:pt-6">
      <Breadcrumb items={crumbs} className="hidden md:block" />
      {hero ?? (
        <div className="mt-1 md:mt-6">
          <h1 className="text-[22px] font-semibold leading-tight tracking-tight md:text-4xl">{title}</h1>
          {subtitle && <p className="mt-1.5 hidden max-w-xl text-sm text-muted md:block md:text-base">{subtitle}</p>}
        </div>
      )}

      {subs && subs.length > 0 && !hideSubFilter && (
        <nav aria-label="Subcategories" className="no-scrollbar -mx-4 mt-2.5 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:mt-5 md:flex-wrap md:gap-2 md:px-0">
          {[undefined, ...subs].map((s) => {
            const on = (Array.isArray(searchParams.sub) ? searchParams.sub[0] : searchParams.sub) === s;
            return (
              <Link key={s ?? "all"} href={s ? `${basePath}?sub=${encodeURIComponent(s)}` : basePath} aria-current={on ? "true" : undefined}
                className={cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-[13px] font-semibold transition-colors md:h-10 md:px-4 md:text-sm",
                  on ? "border-primary bg-primary text-primary-fg" : "border-primary/50 bg-card text-fg hover:bg-primary/5")}>
                {s ? <Tag className={cn("size-3.5", on ? "text-white" : "text-primary")} /> : <LayoutGrid className={cn("size-3.5", on ? "text-white" : "text-primary")} />}{s ?? "All"}</Link>
            );
          })}
        </nav>
      )}

      {/* Toolbar: sticky under header on mobile so Filter/Sort stay in thumb reach */}
      <div className="sticky top-[66px] z-30 -mx-4 mt-2.5 flex items-center gap-2 border-y border-line bg-bg px-4 py-1.5 shadow-[0_6px_14px_-12px_rgba(0,0,0,0.18)] sm:top-[72px] lg:static lg:top-auto lg:mt-5 lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:shadow-none">
        <p className="hidden text-sm text-muted lg:block lg:flex-1"><b className="text-fg">{total}</b> {total === 1 ? "product" : "products"}</p>
        <FilterSheetButton facets={facets} subs={hideSubFilter ? undefined : subs} total={total} />
        <SortSelect options={SORTS} />
        <p className="ml-auto shrink-0 pr-0.5 text-xs text-muted lg:hidden"><b className="text-fg">{total}</b> {total === 1 ? "item" : "items"}</p>
      </div>
      <div className="mt-2 empty:hidden lg:mt-4"><ActiveFilters facets={facets} /></div>

      <div className="mt-3 flex gap-10 lg:mt-6">
        <FilterSidebar facets={facets} subs={hideSubFilter ? undefined : subs} />
        <div className="min-w-0 flex-1">
          {items.length ? (
            <ProductGrid products={items} className="lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4" />
          ) : (
            <EmptyState icon={<SearchX />} title="No products match" body="Try removing a filter or two to see more."
              action={<Button href={basePath} variant="outline">Clear filters</Button>} />
          )}
          {items.length > 0 && (
            <>
              {/* the rest of the products load below as the shopper scrolls; `key` restarts it whenever a filter / sort / search changes */}
              <MoreProducts key={`${basePath}?${JSON.stringify(searchParams)}`} query={{ ...query, page: undefined, pageSize: undefined }} nextPage={page + 1} pages={pages} total={total}
                className="lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4" />
              {/* without JavaScript (and for search engines) the plain page numbers are still there */}
              <noscript><Pagination page={page} pages={pages} hrefFor={hrefFor} className="mt-10" /></noscript>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
