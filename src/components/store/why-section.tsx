import { Clock, ShieldCheck, Truck } from "lucide-react";
import { LogoImage } from "@/components/brand/logo";
import type { WhyCard } from "@/lib/cms/types";

const FALLBACK_CARDS = [
  { n: "001", icon: ShieldCheck, label: "KYC-verified local makers", title: ["Verified", "Sellers"], text: "Every maker is identity-checked and quality-reviewed before they list a single product — real people, real stock." },
  { n: "002", icon: Clock, label: "Delivered within 48 hours", title: ["Lightning", "Delivery"], text: "Orders are packed and delivered within 48 hours, with live tracking from the moment you order." },
  { n: "003", icon: Truck, label: "Pay at your door", title: ["Cash on", "Delivery"], text: "Prefer to pay when your order arrives? Cash on delivery is available on every order." },
] as const;

const ICONS = [ShieldCheck, Clock, Truck];

export function WhySection({ eyebrow, title, titleHighlight, cards }: { eyebrow?: string; title?: string; titleHighlight?: string; cards?: WhyCard[] }) {
  const CARDS = cards?.length
    ? cards.slice(0, 3).map((c, i) => ({ n: String(i + 1).padStart(3, "0"), icon: ICONS[i % ICONS.length], label: c.label, title: [c.titleLine1, c.titleLine2] as const, text: c.text }))
    : FALLBACK_CARDS;
  const ey = eyebrow || "Why ManaBrand";
  const t = title || "Beyond the Product";
  const th = titleHighlight || "Product";
  return (
    <section aria-labelledby="why-h" data-round className="bg-white text-black">
      <div className="container-page py-12 md:py-14">
        
          <p className="text-[11px] font-extrabold uppercase tracking-[0.55em] text-black sm:text-xs">{ey}</p>
          <h2 id="why-h" className="mt-3 flex items-center justify-center gap-3 text-[24px] font-black uppercase leading-none tracking-[-0.03em] text-black sm:text-3xl lg:text-[40px]">
            <span>{th && t.includes(th) ? <>{t.split(th)[0]}<span className="text-primary">{th}</span>{t.split(th).slice(1).join(th)}</> : t}</span>
            <span aria-hidden className="shrink-0"><LogoImage size="xs" className="h-9 lg:h-11" /></span>
          </h2>
        

        {/* Mobile: pure-CSS auto-scrolling marquee of the cards (list duplicated so the loop is seamless).
            Desktop: the original 3-column grid, static. */}
        <div className="mt-7 md:mt-9 md:grid md:grid-cols-3 md:gap-5">
          <div className="marquee -mx-4 overflow-hidden md:hidden" aria-label="Why ManaBrand cards (auto-scrolling)">
            <div className="marquee-track flex gap-3 pb-1 pl-4 pr-1" style={{ "--marquee-s": "30s" } as React.CSSProperties}>
              {[...CARDS, ...CARDS].map((c, i) => (
                <article key={`${c.n}-${i}`} aria-hidden={i >= CARDS.length} className="group flex w-[72vw] shrink-0 flex-col rounded-[22px] border border-black/10 bg-white p-4 sm:w-[52vw]">
                  <div className="flex items-start justify-between">
                    <span className="grid size-11 place-items-center rounded-[16px] bg-black text-white">
                      <c.icon className="size-5" strokeWidth={1.8} />
                    </span>
                    <span className="font-mono text-xs tracking-widest text-black/30">{c.n}</span>
                  </div>
                  <p className="mt-4 font-mono text-[10px] font-medium uppercase tracking-[0.28em] text-primary/80">{c.label}</p>
                  <h3 className="mt-1.5 text-[20px] font-extrabold leading-[1.05] tracking-[-0.03em] text-black">
                    {c.title[0]} <span className="text-black/30">{c.title[1]}</span>
                  </h3>
                  <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-black/60">{c.text}</p>
                </article>
              ))}
            </div>
          </div>
          {CARDS.map((c, i) => (
            <article key={c.n} style={{ "--i": i } as React.CSSProperties} className="group hidden h-full flex-col rounded-[32px] border border-black/10 bg-white p-6 transition-colors hover:border-primary md:flex">
              <div className="flex items-start justify-between">
                <span className="grid size-16 place-items-center rounded-[22px] bg-black text-white transition-colors group-hover:bg-primary">
                  <c.icon className="size-7" strokeWidth={1.8} />
                </span>
                <span className="font-mono text-sm tracking-widest text-black/30">{c.n}</span>
              </div>
              <p className="mt-7 font-mono text-[11px] font-medium uppercase tracking-[0.28em] text-primary/80">{c.label}</p>
              <h3 className="mt-2 text-[30px] font-extrabold leading-[1.05] tracking-[-0.03em] text-black">
                {c.title[0]}<br /><span className="text-black/30">{c.title[1]}</span>
              </h3>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-black/60">{c.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
