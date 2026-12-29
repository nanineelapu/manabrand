/**
 * The home-page sale popup ("New Year sale · 50% OFF"). It opens a few seconds after the home page loads, with a
 * Shop-now button and a close button. The admin edits it in Admin → Settings → Sale popup (stored in settings.promo),
 * so changing it to Pongal, Diwali etc. needs no code change.
 */

export type PromoTheme = "newyear" | "pongal" | "sale" | "festive";
export type PromoFrequency = "session" | "day" | "always";

export interface PromoConfig {
  enabled: boolean;
  theme: PromoTheme;
  /** small line above the big text, e.g. "New Year Sale" */
  eyebrow: string;
  /** the big text, e.g. "50% OFF" */
  big: string;
  /** headline under the big text, e.g. "Happy New Year from ManaBrand" */
  title: string;
  subtitle: string;
  cta: string;
  href: string;
  /** seconds after the home page loads before the popup opens */
  delaySec: number;
  /** session = once per visit, day = once a day, always = on every home-page load */
  frequency: PromoFrequency;
  /** optional first / last day it shows (YYYY-MM-DD, shopper's local date); empty = no limit */
  startsOn: string;
  endsOn: string;
}

export const PROMO_THEMES: { value: PromoTheme; label: string; emoji: string; icons: string[] }[] = [
  { value: "newyear", label: "New Year", emoji: "🎆", icons: ["🎆", "✨", "🎉", "🥂"] },
  { value: "pongal", label: "Pongal", emoji: "🌾", icons: ["🌾", "🍯", "☀️", "🐂"] },
  { value: "sale", label: "Big sale", emoji: "🛍️", icons: ["🛍️", "⚡", "💥", "🏷️"] },
  { value: "festive", label: "Festival", emoji: "🪔", icons: ["🪔", "✨", "🎊", "🌸"] },
];

export const DEFAULT_PROMO: PromoConfig = {
  enabled: true,
  theme: "newyear",
  eyebrow: "New Year Sale",
  big: "50% OFF",
  title: "Happy New Year from ManaBrand!",
  subtitle: "Start the year in style — up to 50% off on men’s and women’s fashion. Limited time only.",
  cta: "Click here to buy",
  href: "/sale",
  delaySec: 3,
  frequency: "session",
  startsOn: "",
  endsOn: "",
};

/** One-click starting points in the admin; the admin can still edit every word afterwards. */
export const PROMO_PRESETS: { label: string; values: Partial<PromoConfig> }[] = [
  { label: "New Year", values: { theme: "newyear", eyebrow: "New Year Sale", big: "50% OFF", title: "Happy New Year from ManaBrand!", subtitle: "Start the year in style — up to 50% off on men’s and women’s fashion. Limited time only.", cta: "Click here to buy", href: "/sale" } },
  { label: "Pongal", values: { theme: "pongal", eyebrow: "Pongal Special", big: "40% OFF", title: "Happy Pongal from ManaBrand!", subtitle: "Celebrate the harvest festival in new clothes — festive offers on sarees, kurtas and more.", cta: "Shop Pongal offers", href: "/sale" } },
  { label: "Big sale", values: { theme: "sale", eyebrow: "Mega Sale", big: "FLAT 30% OFF", title: "Only for a few days", subtitle: "Our biggest sale of the season is live. Grab your favourites before they’re gone.", cta: "Shop the sale", href: "/sale" } },
  { label: "Festival", values: { theme: "festive", eyebrow: "Festive Offer", big: "UP TO 50% OFF", title: "Celebrate in style", subtitle: "Fresh festive looks from our sellers, delivered within 24 hours.", cta: "Shop now", href: "/new" } },
];

const THEMES = new Set<string>(PROMO_THEMES.map((t) => t.value));
const clip = (v: unknown, max: number, fallback = "") => (typeof v === "string" ? v.trim().slice(0, max) : fallback);
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? v.trim() : "");

/** Clean whatever is stored (or typed) into a safe, complete config. `missing` = nothing saved yet. */
export function normalizePromo(raw: unknown, missing: PromoConfig | null = null): PromoConfig | null {
  if (!raw || typeof raw !== "object") return missing;
  const r = raw as Record<string, unknown>;
  const href = clip(r.href, 200, "/sale");
  const delay = Number(r.delaySec);
  return {
    enabled: r.enabled === true,
    theme: THEMES.has(String(r.theme)) ? (r.theme as PromoTheme) : "newyear",
    eyebrow: clip(r.eyebrow, 40),
    big: clip(r.big, 24),
    title: clip(r.title, 90),
    subtitle: clip(r.subtitle, 220),
    cta: clip(r.cta, 32, "Shop now") || "Shop now",
    // only the shop's own pages or a full https link; anything else falls back to the sale page
    href: (href.startsWith("/") && !href.startsWith("//")) || /^https:\/\//i.test(href) ? href : "/sale",
    delaySec: Number.isFinite(delay) ? Math.min(30, Math.max(0, Math.round(delay))) : 3,
    frequency: r.frequency === "day" || r.frequency === "always" ? r.frequency : "session",
    startsOn: day(r.startsOn),
    endsOn: day(r.endsOn),
  };
}

/** Is the popup switched on and inside its date range? `today` is a local YYYY-MM-DD. */
export function isPromoLive(p: PromoConfig | null | undefined, today: string): p is PromoConfig {
  if (!p || !p.enabled || !(p.big || p.title)) return false;
  if (p.startsOn && today < p.startsOn) return false;
  if (p.endsOn && today > p.endsOn) return false;
  return true;
}

/** Changes whenever the admin edits the wording, so a changed popup shows again even to someone who closed the old one. */
export function promoSignature(p: PromoConfig): string {
  const s = [p.theme, p.eyebrow, p.big, p.title, p.subtitle, p.cta, p.href].join("|");
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
