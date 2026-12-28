/**
 * Delivery rules, in one place. Used by the store (cart, checkout, address form, product page), the admin settings
 * screen and the server actions. The database applies the same rules inside place_order, so a browser can never choose its own fee.
 *
 * A shopper picks the AREA their order goes to (Ichapuram town, a nearby village, another town) and the area sets the fee.
 * The areas and their fees are edited in Admin → Settings → Shipping (stored in settings.shipping).
 */

/** How long delivery takes, as shown everywhere — one place to change the wording. */
export const DELIVERY_PROMISE = "within 24 hours";
export const DELIVERY_BADGE = "24-hour delivery";
export const DELIVERY_ONE_DAY = "1-day delivery";

export type DeliveryZone = "town" | "village" | "outside";
export interface DeliveryArea { name: string; zone: DeliveryZone; fee: number }
export interface ShippingConfig {
  areas: DeliveryArea[];
  /** fee for a place that is not in the list (the shopper typed their own village) */
  otherFee: number;
  /** cash-on-delivery handling fee (0 = none) */
  codFee: number;
}

/** The shopper chose "my place is not listed". */
export const OTHER_AREA = "Other place";

export const ZONES: { zone: DeliveryZone; label: string; hint: string }[] = [
  { zone: "town", label: "Ichapuram town", hint: "Inside Ichapuram — streets, colonies, the bus stand area" },
  { zone: "village", label: "Nearby villages", hint: "Villages around Ichapuram" },
  { zone: "outside", label: "Other towns", hint: "Towns outside Ichapuram" },
];

/** Starting rules (also what the database is seeded with): Ichapuram town ₹29, everywhere else ₹49. The admin edits every fee in Admin → Settings → Shipping. */
export const DEFAULT_SHIPPING: ShippingConfig = {
  areas: [
    { name: "Ichapuram", zone: "town", fee: 29 },
    { name: "Mandapalli", zone: "village", fee: 49 },
    { name: "Harishchandrapuram", zone: "village", fee: 49 },
    { name: "Totturu", zone: "village", fee: 49 },
    { name: "Sompeta", zone: "outside", fee: 49 },
    { name: "Kaviti", zone: "outside", fee: 49 },
    { name: "Kanchili", zone: "outside", fee: 49 },
    { name: "Palasa–Kasibugga", zone: "outside", fee: 49 },
    { name: "Mandasa", zone: "outside", fee: 49 },
    { name: "Tekkali", zone: "outside", fee: 49 },
  ],
  otherFee: 49,
  codFee: 0,
};

const clampFee = (n: unknown, fallback: number) => { const v = Math.round(Number(n)); return Number.isFinite(v) ? Math.min(2000, Math.max(0, v)) : fallback; };

/** Read whatever is stored (old or new shape) into a clean config. Missing areas fall back to the defaults, so the store never breaks. */
export function normalizeShipping(raw: unknown): ShippingConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const seen = new Set<string>();
  const areas: DeliveryArea[] = [];
  for (const a of Array.isArray(r.areas) ? r.areas : []) {
    const o = (a && typeof a === "object" ? a : {}) as Record<string, unknown>;
    const name = String(o.name ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    const key = name.toLowerCase();
    if (!name || seen.has(key) || key === OTHER_AREA.toLowerCase()) continue;
    seen.add(key);
    areas.push({ name, zone: o.zone === "village" || o.zone === "outside" ? o.zone : "town", fee: clampFee(o.fee, 0) });
  }
  return {
    areas: areas.length ? areas : DEFAULT_SHIPPING.areas,
    otherFee: clampFee(r.otherFee, DEFAULT_SHIPPING.otherFee),
    codFee: clampFee(r.codFee, 0),
  };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The listed area a name (or an address's town/village) refers to, if any. */
export const findArea = (cfg: ShippingConfig, name?: string | null) => (name ? cfg.areas.find((a) => same(a.name, name)) : undefined);

/** What delivery to this area costs. An area that is not listed pays the "other place" fee. */
export function deliveryFee(cfg: ShippingConfig, name?: string | null): number {
  return findArea(cfg, name)?.fee ?? cfg.otherFee;
}

/** The area an address belongs to: its saved area, else its town/village if that is listed, else "Other place". */
export function areaOfAddress(cfg: ShippingConfig, a: { area?: string | null; city?: string | null }): string {
  return findArea(cfg, a.area)?.name ?? findArea(cfg, a.city)?.name ?? OTHER_AREA;
}

/** Cheapest and dearest listed fee — "Delivery from ₹29". */
export const feeRange = (cfg: ShippingConfig) => { const f = cfg.areas.map((a) => a.fee); return { min: Math.min(...f, cfg.otherFee), max: Math.max(...f, cfg.otherFee) }; };

const money = (f: number[]) => (Math.min(...f) === Math.max(...f) ? `₹${f[0]}` : `₹${Math.min(...f)}–₹${Math.max(...f)}`);
/** "₹29 inside Ichapuram, ₹49 to nearby villages, ₹79 to other towns" — for the FAQ and policy pages, always in step with the admin settings. */
export function feeSummary(cfg: ShippingConfig): string {
  const pick = (zone: DeliveryZone) => cfg.areas.filter((a) => a.zone === zone).map((a) => a.fee);
  const parts: string[] = [];
  const rest = [...pick("village"), ...pick("outside"), cfg.otherFee];
  if (pick("town").length) parts.push(`${money(pick("town"))} inside Ichapuram`);
  if (new Set(rest).size === 1) parts.push(`${money(rest)} everywhere else`);   // e.g. "₹29 inside Ichapuram, ₹49 everywhere else"
  else {
    if (pick("village").length) parts.push(`${money(pick("village"))} to nearby villages`);
    if (pick("outside").length) parts.push(`${money(pick("outside"))} to other towns`);
  }
  return parts.join(", ");
}
