"use client";

import { useEffect, useRef, useState } from "react";
import { FallbackImage as Image } from "@/components/brand/fallback-image";
import Link from "@/components/ui/link";
import { ArrowRight, X } from "lucide-react";
import { isOptimisable } from "@/components/brand/product-image";
import { isPromoLive, promoSignature, type PromoConfig } from "@/lib/promo";
import { cn } from "@/lib/utils";

const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The offer card itself: a photo strip on top, then big black text and a red button. Also used for the live preview in Admin → Settings → Sale popup. */
export function PromoCard({ promo, photos = [], onClose, onNavigate, preview = false }: { promo: PromoConfig; /** product photos shown when the admin has not uploaded a popup photo */ photos?: string[]; onClose?: () => void; onNavigate?: () => void; preview?: boolean }) {
  const external = /^https:\/\//i.test(promo.href);
  const cta = "group flex w-full items-center justify-center gap-2 bg-[#e11d2e] px-6 py-3.5 text-[15px] font-bold uppercase tracking-wide text-white shadow-md transition-colors hover:bg-[#c8101f] active:scale-[0.99]";
  const strip = promo.image ? [promo.image] : photos.slice(0, 3);
  return (
    <div className="relative w-full overflow-hidden rounded-[4px] bg-white text-black shadow-[0_24px_64px_rgba(0,0,0,0.4)]">
      {strip.length > 0 && (
        <div className={cn("relative grid h-[150px] bg-neutral-100 sm:h-[170px]", strip.length === 2 && "grid-cols-2", strip.length >= 3 && "grid-cols-3")}>
          {strip.map((src) => (
            <span key={src} className="relative block overflow-hidden">
              <Image src={src} alt="" fill sizes="(min-width: 640px) 140px, 33vw" unoptimized={!isOptimisable(src)} className={cn("object-cover", promo.image ? "object-center" : "object-top")} />
            </span>
          ))}
        </div>
      )}
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Close offer" className="absolute right-2.5 top-2.5 z-10 grid size-9 place-items-center rounded-[3px] bg-white text-black shadow-md transition-colors hover:bg-neutral-100">
          <X className="size-5" />
        </button>
      )}
      <div className={cn("px-6 pb-5 text-center sm:px-7", strip.length ? "pt-5" : "pt-9")}>
        {promo.eyebrow && <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[#e11d2e]">{promo.eyebrow}</p>}
        {promo.big && <p className={cn("font-display font-black leading-none tracking-tight text-black", promo.eyebrow && "mt-2", promo.big.length > 9 ? "text-[34px] sm:text-[40px]" : "text-[52px] sm:text-[60px]")}>{promo.big}</p>}
        {promo.title && <h2 id={preview ? undefined : "promo-title"} className="mt-3 font-display text-[19px] font-extrabold leading-snug text-black sm:text-[21px]">{promo.title}</h2>}
        {promo.subtitle && <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-700">{promo.subtitle}</p>}
        <div className="mt-4">
          {preview ? (
            <span className={cta}>{promo.cta}<ArrowRight className="size-4" /></span>
          ) : external ? (
            <a href={promo.href} target="_blank" rel="noopener noreferrer" onClick={onNavigate} className={cta}>{promo.cta}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></a>
          ) : (
            <Link href={promo.href} onClick={onNavigate} className={cta}>{promo.cta}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></Link>
          )}
        </div>
        {onClose && <button type="button" onClick={onClose} className="mt-2.5 text-[13px] font-medium text-neutral-600 underline-offset-4 hover:text-black hover:underline">No thanks, continue shopping</button>}
      </div>
    </div>
  );
}

/**
 * The sale popup on the home page: opens a few seconds after the page loads (delay set in the admin), closes with the ✕,
 * the "No thanks" link, a tap outside the card, or Esc. By default it shows once per visit; the admin can choose once a day or every time.
 * It never opens over the welcome-bonus popup, and a popup the admin has just edited shows again even to people who closed the old one.
 */
export function PromoPopup({ promo, photos }: { promo: PromoConfig | null; photos?: string[] }) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!promo || !isPromoLive(promo, localDay())) return;
    const key = `mb_promo_${promoSignature(promo)}`;
    const seen = () => {
      try {
        if (promo.frequency === "session") return !!sessionStorage.getItem(key);
        if (promo.frequency === "day") return localStorage.getItem(key) === localDay();
      } catch {}
      return false;
    };
    if (seen()) return;
    // wait at least until the logo splash has gone, then the delay the admin chose
    const t = window.setTimeout(() => {
      if (seen()) return;
      try { if (sessionStorage.getItem("mana_welcome_wallet") || /[?&](welcome_wallet|new_account)=1/.test(location.search)) return; } catch {}
      try {
        if (promo.frequency === "session") sessionStorage.setItem(key, "1");
        if (promo.frequency === "day") localStorage.setItem(key, localDay());
      } catch {}
      setOpen(true);
    }, Math.max(1200, promo.delaySec * 1000));
    return () => window.clearTimeout(t);
  }, [promo]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus({ preventScroll: true });
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  if (!open || !promo) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="promo-title" className="fixed inset-0 z-[65] grid place-items-center overflow-y-auto p-4">
      <div className="fixed inset-0 animate-fade-in bg-black/65 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden />
      <div ref={panelRef} tabIndex={-1} style={{ outline: "none" }} className="relative z-10 w-full max-w-[420px] animate-pop-in">
        <PromoCard promo={promo} photos={photos} onClose={() => setOpen(false)} onNavigate={() => setOpen(false)} />
      </div>
    </div>
  );
}
