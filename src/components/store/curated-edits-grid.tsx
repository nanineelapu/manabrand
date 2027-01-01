import Link from "@/components/ui/link";
import { ArrowUpRight, Clock, Flame, PackageCheck, Sparkles, Tag, TrendingUp } from "lucide-react";
import type { Product } from "@/types";
import { cn } from "@/lib/utils";
import type { EditTile } from "@/lib/cms/types";

interface Edit {
  key: string;
  title: string;
  href: string;
  icon: typeof Clock;
  tone: string;
}

const FALLBACK_EDITS: Edit[] = [
  { key: "new-in",        title: "New Drops",     href: "/new",                               icon: Sparkles,     tone: "from-[#1a1a2e] to-[#0f0f1f] text-white" },
  { key: "under-999",     title: "Under ₹999",    href: "/shop?max=999&sort=price-asc",       icon: Tag,          tone: "from-[#fbcfe8] to-[#f9a8d4] text-[#831843]" },
  { key: "trending",      title: "Trending",      href: "/shop?sort=rating",                  icon: Flame,        tone: "from-[#e0247a] to-[#c01865] text-white" },
  { key: "best-sellers",  title: "Best Sellers",  href: "/shop?sort=rating&rating=4",         icon: PackageCheck, tone: "from-[#0f766e] to-[#064e3b] text-white" },
  { key: "deal-of-day",   title: "Big Discounts", href: "/shop?discount=20&sort=discount",    icon: TrendingUp,   tone: "from-[#fef3c7] to-[#fde68a] text-[#78350f]" },
  { key: "weekend",       title: "Weekend Vibes", href: "/shop?sort=new",                     icon: Clock,        tone: "from-[#581c87] to-[#3b0764] text-white" },
];

const ICONS = [Sparkles, Tag, Flame, PackageCheck, TrendingUp, Clock];
const TONES = FALLBACK_EDITS.map((e) => e.tone);

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function CuratedEditsGrid({ products: _products, tiles, eyebrow, title: sectionTitle }: { products?: Product[]; tiles?: EditTile[]; eyebrow?: string; title?: string }) {
  const EDITS: Edit[] = tiles?.length
    ? tiles.slice(0, 6).map((t, i) => ({ key: `tile-${i}`, title: t.title, href: t.href, icon: ICONS[i % ICONS.length], tone: TONES[i % TONES.length] }))
    : FALLBACK_EDITS;
  return (
    <section aria-labelledby="edits-h" data-round className="bg-white">
      <div className="container-page py-3 md:py-5">
        <div className="mb-2.5 flex items-end justify-between gap-3">
          <div>
            <p className="text-[9.5px] font-extrabold uppercase tracking-[0.28em] text-primary">{eyebrow || "Curated"}</p>
            <h2 id="edits-h" className="mt-0.5 text-[16px] font-black tracking-tight sm:text-[18px]">{sectionTitle || "Today\u2019s Edits"}</h2>
          </div>
          <Link href="/shop" className="inline-flex items-center gap-0.5 text-[11.5px] font-bold text-primary hover:underline">
            Shop all <ArrowUpRight className="size-3" />
          </Link>
        </div>
        <ul className="grid grid-cols-3 gap-1.5 sm:gap-2 lg:grid-cols-6">
          {EDITS.map((e, i) => (
            <li key={e.key} style={{ "--i": i } as React.CSSProperties} className="rise">
              <Link
                href={e.href}
                className={cn(
                  "group relative flex aspect-square flex-col items-start justify-between overflow-hidden rounded-[12px] bg-gradient-to-br p-2 transition-transform duration-200 hover:scale-[1.03] sm:rounded-[14px] sm:p-2.5",
                  e.tone,
                )}
              >
                <e.icon className="size-4 opacity-90 sm:size-[18px]" strokeWidth={2.2} />
                <span className="w-full">
                  <span className="block text-[11px] font-black leading-tight tracking-tight sm:text-[12.5px]">
                    {e.title}
                  </span>
                  <span className="mt-0.5 inline-flex items-center gap-0.5 text-[9px] font-semibold opacity-75 sm:text-[9.5px]">
                    Shop <ArrowUpRight className="size-2.5" strokeWidth={2.4} />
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
