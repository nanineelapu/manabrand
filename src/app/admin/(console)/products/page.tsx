import Link from "@/components/ui/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/shared/blocks";
import { ProductsList } from "@/components/shared/products-list";
import { getAllProducts, getAllSellers } from "@/lib/data";
import { GROUPS, groupOf } from "@/lib/fashion";

export const metadata = { title: "Products" };

export default async function AdminProductsPage() {
  const [products, sellers] = await Promise.all([getAllProducts(), getAllSellers()]);
  const activeSellers = sellers.filter((s) => s.status === "active").length;
  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${products.length} products from ${activeSellers} sellers`}
      />

      {/* Group shortcuts — one tile per top-level group (Men, Women, ...). Admin can jump straight
          into a focused subpage for easier catalog monitoring. New groups added later show up here
          automatically because the list comes from GROUPS in the taxonomy. */}
      <section aria-label="Browse by group" className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {GROUPS.map((g) => {
          const n = products.filter((p) => groupOf(p.categorySlug) === g.id).length;
          return (
            <Link
              key={g.id}
              href={`/admin/products/group/${g.id}`}
              className="group flex items-center justify-between gap-4 rounded-card border border-line bg-card p-4 transition-colors hover:border-primary md:p-5"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">{g.name}</p>
                <h3 className="mt-1 text-lg font-semibold">{g.title}</h3>
                <p className="mt-0.5 text-[13px] text-muted">
                  <span className="tabular font-semibold text-fg">{n}</span> product{n === 1 ? "" : "s"}
                </p>
              </div>
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-fg">
                <ArrowRight className="size-4" />
              </span>
            </Link>
          );
        })}
      </section>

      <Suspense>
        <ProductsList
          products={products}
          base="/admin"
          showSeller
          sellerNames={Object.fromEntries(sellers.map((s) => [s.id, s.name]))}
        />
      </Suspense>
    </>
  );
}
