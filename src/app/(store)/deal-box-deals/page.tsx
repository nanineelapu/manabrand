import Link from "next/link";
import { ArrowRight, Crown } from "lucide-react";
import { ProductCard } from "@/components/store/product-card";
import { pageMeta } from "@/lib/seo";
import { getDealBox, queryProducts } from "@/lib/data";
import { getDealBoxPass } from "@/lib/actions/store";
import { memberPriceOf } from "@/lib/magic-hours";
import { cn, formatINR } from "@/lib/utils";
import type { Product } from "@/types";

export function generateMetadata() {
  return pageMeta({ path: "/deal-box-deals", title: "Member Deals — Mana Deal Box", description: "Exclusive member-only discounts on hand-picked fashion. Join the Mana Deal Box to unlock 50% off." });
}

/** /deal-box-deals — every product the admin has flagged as a member-only discount, in one grid.
 *  Members see the discounted price; non-members see the regular price with a "Members only" hint. */
export default async function DealBoxDealsPage() {
  const [cfg, pass] = await Promise.all([getDealBox(), getDealBoxPass()]);
  const isMember = pass.active;
  const products = cfg.memberDealIds.length ? (await queryProducts({ ids: cfg.memberDealIds, pageSize: 60 })).items : [];

  return (
    <main className="container-page py-8 md:py-12">
      {/* header */}
      <header className="rounded-none border border-primary/25 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-6 md:p-10">
        <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-primary">
          <Crown className="size-4" /> Deal Box members
        </div>
        <h1 className="mt-3 font-display text-3xl font-black tracking-tight md:text-4xl">Member deals · {cfg.memberDiscountPct}% off</h1>
        <p className="mt-2 max-w-xl text-sm text-fg/70 md:text-base">
          {isMember
            ? "Your pass unlocks the prices below. The discount is applied automatically at checkout."
            : `These prices are reserved for Mana Deal Box members. Join from ₹${cfg.plans.monthly} and unlock ${cfg.memberDiscountPct}% off on every product here.`}
        </p>
        {!isMember && (
          <Link href="/#dealbox-heading" className="mt-5 inline-flex h-11 items-center gap-2 rounded-none bg-primary px-5 text-[14px] font-bold text-white hover:bg-primary-hover">
            Join from ₹{cfg.plans.monthly} <ArrowRight className="size-4" />
          </Link>
        )}
      </header>

      {/* grid */}
      {products.length === 0 ? (
        <div className="mt-8 rounded-card border border-line bg-card p-10 text-center text-sm text-muted">
          No member deals right now. Check back soon.
        </div>
      ) : (
        <>
          <p className="mt-8 text-sm text-muted">{products.length} product{products.length === 1 ? "" : "s"}</p>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => <DealCard key={p.id} product={p} discountPct={cfg.memberDiscountPct} isMember={isMember} />)}
          </div>
        </>
      )}
    </main>
  );
}

function DealCard({ product: p, discountPct, isMember }: { product: Product; discountPct: number; isMember: boolean }) {
  const memberPrice = memberPriceOf({ memberDealIds: [p.id], memberDiscountPct: discountPct }, p.id, p.price)!;
  return (
    <div className="relative">
      <ProductCard product={p} />
      {/* overlay the member chip + member price on top of the stock price */}
      <span className="pointer-events-none absolute left-4 top-4 z-10 inline-flex items-center gap-1 rounded-none bg-primary px-2.5 py-1 text-[11px] font-black text-white">
        <Crown className="size-3" strokeWidth={2.6} /> {discountPct}% OFF
      </span>
      <p className={cn("mt-1 px-1 text-[12px] font-semibold", isMember ? "text-primary" : "text-muted")}>
        {isMember ? `Your price ${formatINR(memberPrice)} · you save ${formatINR(p.price - memberPrice)}` : `Members pay ${formatINR(memberPrice)}`}
      </p>
    </div>
  );
}
