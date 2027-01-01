import Link from "@/components/ui/link";
import { BadgeCheck, MapPin, Star } from "lucide-react";
import { Breadcrumb } from "@/components/ui/display";
import { getActiveSellers } from "@/lib/data";
import { AREA } from "@/lib/locale";
import { JsonLd, breadcrumbJsonLd, pageMeta } from "@/lib/seo";
import { formatNumber } from "@/lib/utils";

export const metadata = pageMeta({
  title: "Our Sellers — Identity-Verified Local Fashion Makers",
  description: `Every seller on ManaBrand is identity-verified. Shop clothes from local makers across ${AREA.town} and ${AREA.district} district with 24-hour delivery and 7-day exchanges.`,
  path: "/sellers",
});

export default async function SellersPage() {
  const sellers = await getActiveSellers();

  return (
    <div className="container-page pb-20 pt-4 md:pb-16 md:pt-6">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Sellers" }])} />
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Sellers" }]} />

      <header className="mt-6 max-w-3xl">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-primary">
          <BadgeCheck className="mr-1 inline-block size-3" /> Identity-verified
        </p>
        <h1 className="mt-2 font-display text-[34px] font-extrabold leading-[1.05] tracking-tight md:text-5xl">Our sellers</h1>
        <p className="mt-4 text-[15.5px] leading-relaxed text-muted md:text-base">
          Every seller on ManaBrand is identity-checked and quality-reviewed before a single product goes live. They are the local makers, tailors and shop owners of {AREA.town} and {AREA.district} district — the people who stitch, source and style what you wear.
        </p>
      </header>

      {sellers.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-line bg-bg-subtle p-6 text-center text-muted">No sellers to show yet — check back soon.</p>
      ) : (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-3">
          {sellers.map((s) => (
            <li key={s.id}>
              <Link
                href={`/sellers/${s.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-[22px] border border-line bg-card transition-colors hover:border-primary"
              >
                <div className="h-16 w-full" style={{ background: `linear-gradient(120deg, ${s.tone[0]}, ${s.tone[1]})` }} />
                <div className="relative -mt-7 flex items-center gap-3 px-5">
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl border-4 border-card font-display text-2xl font-semibold text-white shadow-card" style={{ background: s.tone[1] }}>
                    {s.name[0]}
                  </span>
                  <div className="min-w-0 pt-6">
                    <h2 className="truncate text-[15px] font-bold">{s.name}</h2>
                    <p className="flex items-center gap-1 truncate text-xs text-muted">
                      <MapPin className="size-3" /> {s.city || AREA.town}
                    </p>
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 min-h-10 px-5 text-[13px] leading-relaxed text-muted">{s.blurb || `Local fashion from ${s.name}.`}</p>
                <dl className="mt-3 flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[12px] text-muted">
                  <div className="flex items-center gap-1">
                    <Star className="size-3.5 fill-warning text-warning" />
                    <dt className="sr-only">Rating</dt>
                    <dd className="font-semibold tabular text-fg">{s.rating ? s.rating.toFixed(1) : "New"}</dd>
                  </div>
                  <div><dt className="sr-only">Products</dt><dd>{formatNumber(s.productCount)} products</dd></div>
                  <div><dt className="sr-only">Followers</dt><dd>{formatNumber(s.followers)} followers</dd></div>
                </dl>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
