import Link from "@/components/ui/link";
import { Users } from "lucide-react";
import { DealBoxManager } from "@/components/admin/dealbox-manager";
import { PageHeader } from "@/components/shared/blocks";
import { adminGetDealBoxPasses } from "@/lib/actions/store";
import { getAllProducts, getDealBox } from "@/lib/data";
import { catTitle } from "@/lib/fashion";

export const metadata = { title: "Deal Box" };

export default async function DealBoxPage() {
  const [cfg, products, { summary }] = await Promise.all([getDealBox(), getAllProducts(), adminGetDealBoxPasses()]);
  return (
    <>
      <PageHeader
        title="Mana Deal Box"
        subtitle="The members’ daily offer: set when it opens, the pass price and which products to feature."
        actions={
          <Link href="/admin/deal-box/members" className="group inline-flex h-11 items-center gap-2 rounded-ctl border border-primary bg-primary/10 px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-white">
            <Users className="size-4" />
            View members <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-white group-hover:bg-white group-hover:text-primary">{summary.activeMembers}</span>
          </Link>
        }
      />
      <DealBoxManager initial={cfg} products={products.filter((p) => p.status === "active").map((p) => ({ id: p.id, name: p.name, category: catTitle(p.categorySlug), price: p.price }))} />
    </>
  );
}
