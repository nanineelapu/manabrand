import Link from "@/components/ui/link";
import { ArrowRight, Boxes, LineChart, Megaphone, Shirt, Sparkles, Store, Truck, Wallet } from "lucide-react";
import { ProductImage } from "@/components/brand/product-image";

/**
 * "Sell on ManaBrand" — a themed strip above the footer that tells any small business they can list on ManaBrand.
 * Clothing is the flagship, but the marketplace is open to footwear, bags, home & decor, gifts, beauty, etc.
 * White background with pink accents so it reads as part of the brand's light content sections.
 */

const PERKS = [
  { icon: Wallet,     title: "Easy payouts",      text: "Settlements straight to your bank, every week." },
  { icon: Truck,      title: "We handle delivery", text: "Our own team picks up and drops off — no courier hassle." },
  { icon: Megaphone,  title: "Local reach",       text: "Every listing shown to shoppers in and around Ichapuram first." },
  { icon: LineChart,  title: "Real-time dashboard", text: "Orders, stock, payouts and reviews — all in one place." },
  { icon: Boxes,      title: "Simple listings",   text: "Add a product in minutes with photos, sizes and colours." },
  { icon: Store,      title: "Your own storefront", text: "A dedicated seller page with your logo, story and reviews." },
] as const;

/** "What can you sell?" — clothing is called out as the flagship; the rest shows this is a true marketplace. */
const CATEGORIES: { label: string; flagship?: boolean }[] = [
  { label: "Clothing & Fashion", flagship: true },
  { label: "Footwear" },
  { label: "Bags & Accessories" },
  { label: "Jewellery" },
  { label: "Home & Decor" },
  { label: "Gifts" },
  { label: "Beauty & Wellness" },
  { label: "Kids & Baby" },
];

export function SellOnMana({ eyebrow, title, titleHighlight, description }: { eyebrow?: string; title?: string; titleHighlight?: string; description?: string }) {
  const ey = eyebrow || "For sellers · Ichapuram";
  const t = title || "Sell on ManaBrand";
  const th = titleHighlight || "ManaBrand";
  const desc = description || "Run a boutique, footwear shop, gift store, home decor studio or any small business in town? Open your storefront on Ichapuram\u2019s own marketplace and reach every shopper nearby \u2014 we handle delivery, payments and support. Clothing leads today, but we\u2019re open to every category a local business sells.";
  return (
    <section aria-labelledby="sell-h" data-round className="bg-white text-black">
      <div className="container-page py-14 md:py-20">
        {/* min-w-0 on both columns: without it the scrolling perks strip stretched the single phone column wider than the screen and pushed the text off the right edge */}
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 md:grid-cols-[1.1fr_1fr] md:items-center md:gap-14">
          {/* left: the pitch */}
          <div className="min-w-0">
            <p className="eyebrow-outline font-mono text-[14px] uppercase tracking-[0.2em] md:text-[15px]">{ey}</p>
            <h2 id="sell-h" className="mt-3 font-display text-[36px] font-extrabold leading-[1.05] tracking-tight md:text-5xl">
              {th && t.includes(th) ? <>{t.split(th)[0]}<span className="text-primary">{th}</span>{t.split(th).slice(1).join(th)}</> : t}
            </h2>
            <p className="mt-4 max-w-xl text-[16px] font-medium leading-relaxed text-black/75 md:text-[17px]">
              {desc}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/seller/register"
                className="shine inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-primary/90"
              >
                Start selling <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/seller/login"
                className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-5 py-3 text-sm font-semibold text-black transition-colors hover:border-black hover:bg-black hover:text-white"
              >
                Seller sign in
              </Link>
            </div>

            {/* "What can you sell?" — clothing is the current flagship; the rest is coming on as sellers join.
                Rendered as a fixed 2-col grid so chips wrap neatly on phones instead of overflowing sideways. */}
            <div className="mt-7">
              <p className="eyebrow-outline mb-3 flex items-center gap-2 text-[14px] uppercase tracking-[0.16em] md:text-[15px]"><Sparkles className="size-4 text-primary" /> What can you sell?</p>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {CATEGORIES.map((c) => (
                  <li key={c.label}>
                    <span className={c.flagship
                      ? "flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-primary px-2 text-[13px] font-extrabold text-white"
                      : "flex h-10 w-full items-center justify-center rounded-full border-2 border-black/15 bg-neutral-50 px-2 text-[13px] font-bold text-black/85"}>
                      {c.flagship && <Shirt className="size-3.5 shrink-0" />}
                      <span className="truncate">{c.label}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2.5 text-[13px] font-medium text-black/70">Have something else? <Link href="/contact" className="font-semibold text-primary underline underline-offset-2">Tell us</Link> and we&rsquo;ll open the category for you.</p>
            </div>

            <ul className="mt-7 grid grid-cols-3 gap-4 border-t-2 border-black/10 pt-6 text-center text-sm font-semibold text-black/75 md:max-w-md md:text-left">
              <li><p className="text-xl font-extrabold text-black tabular md:text-2xl">0</p><p className="mt-0.5 leading-snug">Listing fee</p></li>
              <li><p className="text-xl font-extrabold text-black tabular md:text-2xl">24h</p><p className="mt-0.5 leading-snug">Delivery, handled</p></li>
              <li><p className="text-xl font-extrabold text-black tabular md:text-2xl">Weekly</p><p className="mt-0.5 leading-snug">Payouts</p></li>
            </ul>
          </div>

          {/* right: the perks — auto-scrolling marquee on mobile (duplicated list, pure CSS loop),
              2-col static grid from sm up. */}
          <div className="min-w-0">
            <div className="marquee -mx-4 overflow-hidden sm:hidden" aria-label="Seller perks (auto-scrolling)">
              <div className="marquee-track flex gap-3 pb-1 pl-4 pr-1" style={{ "--marquee-s": "36s" } as React.CSSProperties}>
                {[...PERKS, ...PERKS].map((p, i) => (
                  <article
                    key={`${p.title}-${i}`}
                    aria-hidden={i >= PERKS.length}
                    className="group flex w-[64vw] shrink-0 items-start gap-3 rounded-[22px] border border-black/10 bg-neutral-50 p-3.5"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                      <p.icon className="size-4.5" strokeWidth={1.9} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-extrabold">{p.title}</h3>
                      <p className="mt-0.5 line-clamp-2 text-[13px] font-medium leading-relaxed text-black/70">{p.text}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
            <div className="rise hidden gap-3 sm:grid sm:grid-cols-2">
              {PERKS.map((p, i) => (
                <article
                  key={p.title}
                  style={{ "--i": i } as React.CSSProperties}
                  className="group flex items-start gap-3 rounded-[22px] border border-black/10 bg-neutral-50 p-4 transition-colors hover:border-primary hover:bg-white md:p-5"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                    <p.icon className="size-5" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold">{p.title}</h3>
                    <p className="mt-0.5 text-[14px] font-medium leading-relaxed text-black/70">{p.text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>

        {/* bottom: a long thin strip of product photos drifting across the width — very subtle, decorative */}
        <div aria-hidden className="mt-12 flex gap-3 overflow-hidden rounded-[28px] border border-black/10 bg-neutral-50 p-3 md:mt-14">
          {["saree", "kurti", "jeans", "shirt", "jacket", "dress"].map((k, i) => (
            <span key={k + i} className="relative aspect-[3/4] w-[90px] shrink-0 overflow-hidden rounded-xl md:w-[110px]">
              <ProductImage photo={k as never} seed={`sell-${k}-${i}`} rounded={false} />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
