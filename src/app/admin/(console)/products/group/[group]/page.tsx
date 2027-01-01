import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/blocks";
import { ProductsList } from "@/components/shared/products-list";
import { getAllProducts, getAllSellers, getCategories } from "@/lib/data";
import { GROUPS, groupOf } from "@/lib/fashion";
import { cn } from "@/lib/utils";

export async function generateStaticParams() {
  return GROUPS.map((g) => ({ group: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const g = GROUPS.find((x) => x.id === group);
  return { title: g ? `${g.title} products` : "Products" };
}

/** /admin/products/group/[group] — Products filtered to one top-level group (Men, Women, ...), with
 *  category chips so the admin can narrow further. New categories added via the Categories admin
 *  page appear here automatically, since the chips come from getCategories(). The route lives
 *  under /group/ so its dynamic slug doesn't collide with the existing /admin/products/[id] route. */
export default async function AdminGroupProductsPage({
  params, searchParams,
}: {
  params: Promise<{ group: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { group } = await params;
  const sp = await searchParams;
  const g = GROUPS.find((x) => x.id === group);
  if (!g) notFound();
  const [allProducts, sellers, cats] = await Promise.all([getAllProducts(), getAllSellers(), getCategories()]);
  const groupCats = cats.filter((c) => groupOf(c.slug) === g.id);
  const activeCat = typeof sp.cat === "string" ? sp.cat : Array.isArray(sp.cat) ? sp.cat[0] : "";
  const products = allProducts.filter((p) => groupOf(p.categorySlug) === g.id && (!activeCat || p.categorySlug === activeCat));
  const activeSellers = sellers.filter((s) => s.status === "active").length;

  return (
    <>
      <PageHeader
        title={`${g.title} products`}
        subtitle={`${products.length} products${activeCat ? ` in ${groupCats.find((c) => c.slug === activeCat)?.name ?? "this category"}` : ` across ${groupCats.length} categories`} · ${activeSellers} active sellers`}
        back={{ href: "/admin/products", label: "All products" }}
      />

      {/* Category chips — drive the ?cat=<slug> filter above. Clicking "All" clears the filter. */}
      <nav aria-label="Categories" className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        <Link
          href={`/admin/products/group/${g.id}`}
          aria-current={activeCat ? undefined : "page"}
          className={cn(
            "inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-[13px] font-semibold transition-colors",
            activeCat ? "border-line bg-card hover:bg-bg-subtle" : "border-primary bg-primary text-primary-fg",
          )}
        >
          All
          <span className={cn("ml-2 tabular", activeCat ? "text-muted" : "text-primary-fg/80")}>
            {allProducts.filter((p) => groupOf(p.categorySlug) === g.id).length}
          </span>
        </Link>
        {groupCats.map((c) => {
          const on = c.slug === activeCat;
          const n = allProducts.filter((p) => p.categorySlug === c.slug).length;
          return (
            <Link
              key={c.slug}
              href={`/admin/products/group/${g.id}?cat=${encodeURIComponent(c.slug)}`}
              aria-current={on ? "page" : undefined}
              className={cn(
                "inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-[13px] font-semibold transition-colors",
                on ? "border-primary bg-primary text-primary-fg" : "border-line bg-card hover:bg-bg-subtle",
              )}
            >
              {c.name}
              <span className={cn("ml-2 tabular", on ? "text-primary-fg/80" : "text-muted")}>{n}</span>
            </Link>
          );
        })}
      </nav>

      {products.length > 0 ? (
        <Suspense>
          <ProductsList
            products={products}
            base="/admin"
            showSeller
            sellerNames={Object.fromEntries(sellers.map((s) => [s.id, s.name]))}
          />
        </Suspense>
      ) : (
        <div className="rounded-card border border-line bg-card p-10 text-center">
          <p className="text-sm font-medium">No products here yet</p>
          <p className="mt-1 text-sm text-muted">
            {activeCat ? "No products in this category." : `No products in ${g.title} yet.`}
          </p>
          <Link href="/admin/products/new" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-accent">
            <ArrowLeft className="size-4 rotate-180" /> Add a product
          </Link>
        </div>
      )}
    </>
  );
}
