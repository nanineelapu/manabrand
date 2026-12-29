"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { PROMO_THEMES, isPromoLive, promoSignature, type PromoConfig, type PromoTheme } from "@/lib/promo";
import { cn } from "@/lib/utils";

/** Colours per theme. The top (hero) part carries the offer; the bottom part is always white so the small text stays easy to read. */
export const PROMO_STYLE: Record<PromoTheme, { hero: string; pill: string; big: string; btn: string; ring: string }> = {
  newyear: { hero: "bg-gradient-to-br from-[#12071f] via-[#2b0d45] to-[#0a1535]", pill: "bg-white/15 text-[#f6d37a]", big: "text-[#f6c453]", btn: "bg-gradient-to-r from-[#f6c453] to-[#ff7ab0] text-[#1a0b2b]", ring: "ring-[#f6c453]/40" },
  pongal: { hero: "bg-gradient-to-br from-[#f59e0b] via-[#ea580c] to-[#b91c1c]", pill: "bg-white/20 text-white", big: "text-white", btn: "bg-gradient-to-r from-[#ea580c] to-[#b91c1c] text-white", ring: "ring-[#ea580c]/40" },
  sale: { hero: "bg-gradient-to-br from-[#e0247a] via-[#ff4f93] to-[#ff8cb6]", pill: "bg-white/20 text-white", big: "text-white", btn: "bg-gradient-to-r from-[#e0247a] to-[#ff6ea7] text-white", ring: "ring-[#e0247a]/40" },
  festive: { hero: "bg-gradient-to-br from-[#6d0f2f] via-[#b3123f] to-[#e8731a]", pill: "bg-white/15 text-[#ffe3a3]", big: "text-[#ffd76a]", btn: "bg-gradient-to-r from-[#b3123f] to-[#e8731a] text-white", ring: "ring-[#b3123f]/40" },
};

const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The offer card itself. Also used for the live preview in Admin → Settings → Sale popup. */
export function PromoCard({ promo, onClose, onNavigate, preview = false }: { promo: PromoConfig; onClose?: () => void; onNavigate?: () => void; preview?: boolean }) {
  const style = PROMO_STYLE[promo.theme];
  const icons = PROMO_THEMES.find((t) => t.value === promo.theme)?.icons ?? [];
  const external = /^https:\/\//i.test(promo.href);
  const cta = cn("group flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-bold shadow-lg transition-transform active:scale-[0.98]", style.btn);
  return (
    <div className={cn("relative w-full overflow-hidden rounded-[28px] bg-white text-neutral-900 shadow-[0_24px_64px_rgba(0,0,0,0.35)] ring-1", style.ring)}>
      <div className={cn("relative overflow-hidden px-6 pb-9 pt-9 text-center", style.hero)}>
        {/* floating festival icons */}
        {icons.map((ic, i) => (
          <span key={i} aria-hidden className={cn("pointer-events-none absolute select-none text-2xl opacity-90 animate-promo-float sm:text-3xl", ["left-4 top-4", "right-14 top-5", "bottom-2 left-3", "bottom-2 right-3"][i])} style={{ animationDelay: `${i * 0.45}s` }}>{ic}</span>
        ))}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close offer" className="absolute right-3 top-3 z-10 grid size-9 place-items-center rounded-full bg-black/25 text-white backdrop-blur transition-colors hover:bg-black/40">
            <X className="size-5" />
          </button>
        )}
        <div className="relative">
          {promo.eyebrow && <span className={cn("inline-block rounded-full px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em]", style.pill)}>{promo.eyebrow}</span>}
          {promo.big && <p className={cn("mx-auto mt-3 max-w-[88%] font-display font-black leading-none tracking-tight drop-shadow-[0_4px_16px_rgba(0,0,0,0.25)]", promo.big.length > 9 ? "text-[30px] sm:text-[36px]" : "text-[44px] sm:text-[52px]", style.big)}>{promo.big}</p>}
        </div>
      </div>
      <div className="px-6 pb-6 pt-5 text-center">
        {promo.title && <h2 id={preview ? undefined : "promo-title"} className="font-display text-xl font-bold leading-snug sm:text-2xl">{promo.title}</h2>}
        {promo.subtitle && <p className="mt-2 text-sm leading-relaxed text-neutral-600">{promo.subtitle}</p>}
        <div className="mt-5">
          {preview ? (
            <span className={cta}>{promo.cta}<ArrowRight className="size-4" /></span>
          ) : external ? (
            <a href={promo.href} target="_blank" rel="noopener noreferrer" onClick={onNavigate} className={cta}>{promo.cta}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></a>
          ) : (
            <Link href={promo.href} onClick={onNavigate} className={cta}>{promo.cta}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></Link>
          )}
        </div>
        {onClose && <button type="button" onClick={onClose} className="mt-3 text-[13px] font-medium text-neutral-500 underline-offset-4 hover:text-neutral-800 hover:underline">No thanks, continue shopping</button>}
      </div>
    </div>
  );
}

/**
 * The sale popup on the home page: opens a few seconds after the page loads (delay set in the admin), closes with the ✕,
 * the "No thanks" link, a tap outside the card, or Esc. By default it shows once per visit; the admin can choose once a day or every time.
 * It never opens over the welcome-bonus popup, and a popup the admin has just edited shows again even to people who closed the old one.
 */
export function PromoPopup({ promo }: { promo: PromoConfig | null }) {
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
      <div ref={panelRef} tabIndex={-1} style={{ outline: "none" }} className="relative z-10 w-full max-w-[400px] animate-pop-in">
        <PromoCard promo={promo} onClose={() => setOpen(false)} onNavigate={() => setOpen(false)} />
      </div>
    </div>
  );
}
