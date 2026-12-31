"use client";

import { FallbackImage as Image } from "@/components/brand/fallback-image";

/** Hero slide 0 — ManaBrand logo animation, lighter than the old HeroBrandFlow.
 *  - one centred logo with a GPU-only breathe animation
 *  - 2 rows of small logos flowing as marquees behind it (left->right and right->left),
 *    low-opacity, so the brand reads as a texture without competing with the hero
 *  - a soft pink radial spotlight and a violet counter-glow
 *  - a radial mask on the marquee so logos fade out towards the edges
 *  No orbits, no pointer-tilt, no 144-image marquee of the old version. */
const LOGO_COUNT = 14;

export function BrandMarkSlide({ active }: { active: boolean }) {
  return (
    <div className="absolute inset-0 -z-20 size-full select-none overflow-hidden bg-[#07060a]" aria-hidden="true">
      {/* soft spotlight */}
      <div className="absolute inset-0 bg-[radial-gradient(60%_70%_at_50%_42%,rgba(224,36,122,0.32),transparent_65%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(44%_52%_at_12%_90%,rgba(98,64,255,0.18),transparent_60%)]" />

      {/* marquee rows — fade at the edges with a radial mask so the big logo stays the hero.
          Pure CSS loop (track duplicated) + will-change on the track for smooth GPU animation. */}
      <div
        className="absolute inset-0 flex flex-col justify-center gap-6 opacity-[0.12] sm:gap-8 sm:opacity-[0.14]"
        style={{
          WebkitMaskImage: "radial-gradient(60% 62% at 50% 50%, transparent 10%, #000 75%)",
          maskImage: "radial-gradient(60% 62% at 50% 50%, transparent 10%, #000 75%)",
        }}
      >
        <div className="marquee overflow-hidden">
          <div className="marquee-track flex items-center gap-10" style={{ "--marquee-s": "38s" } as React.CSSProperties}>
            {Array.from({ length: LOGO_COUNT * 2 }).map((_, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={`r1-${i}`} src="/logo-dark.png" alt="" width={44} height={54} loading="lazy" decoding="async" className="h-10 w-auto shrink-0 sm:h-12" />
            ))}
          </div>
        </div>
        <div className="marquee overflow-hidden">
          <div className="marquee-track flex items-center gap-10" style={{ "--marquee-s": "46s", animationDirection: "reverse" } as React.CSSProperties}>
            {Array.from({ length: LOGO_COUNT * 2 }).map((_, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={`r2-${i}`} src="/logo-dark.png" alt="" width={44} height={54} loading="lazy" decoding="async" className="h-9 w-auto shrink-0 sm:h-11" />
            ))}
          </div>
        </div>
      </div>

      {/* centred logo — breathe animation */}
      <div className="pointer-events-none absolute inset-0 grid place-items-center pb-[clamp(16px,2svh,24px)] pt-[clamp(72px,10svh,110px)]">
        <Image
          src="/logo-dark.png"
          alt=""
          width={819}
          height={1024}
          priority={active}
          quality={90}
          sizes="(min-width:1024px) 320px, 180px"
          className="mana-breathe relative z-10 h-[min(140px,28svh)] w-auto object-contain drop-shadow-[0_18px_40px_rgba(224,36,122,0.45)] sm:h-[min(180px,32svh)] lg:h-[min(240px,34svh)]"
        />
      </div>

      {/* text legibility at the bottom */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
    </div>
  );
}
