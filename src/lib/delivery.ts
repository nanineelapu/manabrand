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
export const OTHER_AREA = "Other city / village";


/** Starting rules (also what the database is seeded with): Ichapuram ₹29, every other city or village ₹49. The admin edits both fees in Admin → Settings → Shipping. */
export const DEFAULT_SHIPPING: ShippingConfig = {
  areas: [{ name: "Ichapuram", zone: "town", fee: 29 }],
  otherFee: 49,
  codFee: 0,
};

const clampFee = (n: unknown, fallback: number) => { const v = Math.round(Number(n)); return Number.isFinite(v) ? Math.min(2000, Math.max(0, v)) : fallback; };

/**
 * Read whatever is stored (old or new shape) into a clean config. Delivery has two prices: the local area (Ichapuram) and
 * everywhere else, so only ONE listed area is kept — an older, longer list collapses to its first town. Missing values fall back to the defaults.
 */
export function normalizeShipping(raw: unknown): ShippingConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = (Array.isArray(r.areas) ? r.areas : []).map((a) => (a && typeof a === "object" ? a : {}) as Record<string, unknown>)
    .filter((o) => String(o.name ?? "").trim() && String(o.name).trim().toLowerCase() !== OTHER_AREA.toLowerCase());
  const o = list.find((x) => x.zone !== "village" && x.zone !== "outside") ?? list[0];
  const local: DeliveryArea = o
    ? { name: String(o.name).trim().replace(/\s+/g, " ").slice(0, 60), zone: "town", fee: clampFee(o.fee, DEFAULT_SHIPPING.areas[0].fee) }
    : DEFAULT_SHIPPING.areas[0];
  return {
    areas: [local],
    otherFee: clampFee(r.otherFee, DEFAULT_SHIPPING.otherFee),
    codFee: clampFee(r.codFee, 0),
  };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The local area (Ichapuram) — the only place with its own price. */
export const localArea = (cfg: ShippingConfig): DeliveryArea => cfg.areas[0] ?? DEFAULT_SHIPPING.areas[0];

/** The listed area a name (or an address's town/village) refers to — only the local area is listed. */
export const findArea = (cfg: ShippingConfig, name?: string | null) => (name && same(localArea(cfg).name, name) ? localArea(cfg) : undefined);

/** What delivery to this area costs: the local price in Ichapuram, the "other city / village" price anywhere else. */
export function deliveryFee(cfg: ShippingConfig, name?: string | null): number {
  return findArea(cfg, name)?.fee ?? cfg.otherFee;
}

/** The area an address belongs to: Ichapuram if its saved area or its city says so, otherwise "Other city / village". */
export function areaOfAddress(cfg: ShippingConfig, a: { area?: string | null; city?: string | null }): string {
  return findArea(cfg, a.area)?.name ?? findArea(cfg, a.city)?.name ?? OTHER_AREA;
}

/** Cheapest and dearest fee — "Delivery from ₹29". */
export const feeRange = (cfg: ShippingConfig) => { const f = [localArea(cfg).fee, cfg.otherFee]; return { min: Math.min(...f), max: Math.max(...f) }; };

/** "₹29 inside Ichapuram, ₹49 everywhere else" — for the FAQ and policy pages, always in step with the admin settings. */
export function feeSummary(cfg: ShippingConfig): string {
  const l = localArea(cfg);
  return l.fee === cfg.otherFee ? `₹${l.fee} everywhere` : `₹${l.fee} inside ${l.name}, ₹${cfg.otherFee} everywhere else`;
}
