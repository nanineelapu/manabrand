"use client";

import Image from "next/image";

/** Hero slide 0 — simple, lightweight ManaBrand logo animation.
 *  Replaces the heavier HeroBrandFlow (which rendered 144 looping tiny logos, orbiting sparks,
 *  a rotating ring and a 3D pointer-tilt). This version:
 *    - one centred logo on a soft radial pink spotlight
 *    - a gentle breathe animation on the logo (CSS, GPU-friendly, pauses under reduced-motion)
 *    - two very soft background glows, no masks, no marquees, no JS listeners
 *  Fully decorative and aria-hidden; sits behind the tabs/icons that overlay the hero bottom. */
export function BrandMarkSlide({ active }: { active: boolean }) {
  return (
    <div className="absolute inset-0 -z-20 size-full select-none overflow-hidden bg-[#07060a]" aria-hidden="true">
      {/* soft spotlight — pink on the right, cool shadow on the left */}
      <div className="absolute inset-0 bg-[radial-gradient(60%_70%_at_50%_42%,rgba(224,36,122,0.32),transparent_65%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(44%_52%_at_12%_90%,rgba(98,64,255,0.18),transparent_60%)]" />

      {/* centred logo — simple breathe animation */}
      <div className="pointer-events-none absolute inset-x-0 top-[clamp(72px,10svh,120px)] grid place-items-center lg:top-1/2 lg:-translate-y-1/2">
        <Image
          src="/logo-dark.png"
          alt=""
          width={819}
          height={1024}
          priority={active}
          quality={90}
          sizes="(min-width:1024px) 320px, 200px"
          className="mana-breathe h-[min(150px,17svh)] w-auto object-contain drop-shadow-[0_18px_40px_rgba(224,36,122,0.45)] sm:h-[min(200px,20svh)] lg:h-[min(280px,34svh)]"
        />
      </div>

      {/* text legibility — darken the bottom so the shopping panel reads well */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
    </div>
  );
}
