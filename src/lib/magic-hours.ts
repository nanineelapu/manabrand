/**
 * "Magic hours": the daily window when the Mana Deal Box opens for members.
 * The hours, price and picked products are edited by the admin in Admin → Deal Box (stored in the `dealbox` setting).
 */
export type DealPlan = "monthly" | "quarterly" | "yearly";
export interface DealPlanPrices { monthly: number; quarterly: number; yearly: number }
export interface DealBoxConfig {
  enabled: boolean;
  /** true = open 24 hours a day, every day (no countdown). false = only during the daily magic hours below. */
  allDay: boolean;
  startHour: number;   // 0–23, India time
  endHour: number;     // 0–23, India time (must be after startHour)
  /** Three subscription tiers in ₹. */
  plans: DealPlanPrices;
  /** "Today's picks for members" — a small rail shown inside the Deal Box section. */
  productIds: string[];
  /** The products that ACTIVE members get discounted on, shown below the Deal Box and on /deal-box-deals. */
  memberDealIds: string[];
  /** Percent off applied at checkout for members on products in memberDealIds (1–90). */
  memberDiscountPct: number;
}
export const DEFAULT_DEALBOX: DealBoxConfig = { enabled: true, allDay: true, startHour: 20, endHour: 22, plans: { monthly: 49, quarterly: 99, yearly: 399 }, productIds: [], memberDealIds: [], memberDiscountPct: 50 };

/** How many days each plan buys (used to compute expires_at server-side). */
export const PLAN_DAYS: Record<DealPlan, number> = { monthly: 30, quarterly: 90, yearly: 365 };
export const PLAN_LABEL: Record<DealPlan, string> = { monthly: "1 month", quarterly: "3 months", yearly: "1 year" };

/** Merge whatever is stored with the defaults, and clamp the values so a bad save can never break the page. */
export function normalizeDealBox(raw: (Partial<DealBoxConfig> & { price?: number }) | null | undefined): DealBoxConfig {
  const c = { ...DEFAULT_DEALBOX, ...(raw ?? {}) };
  const start = Math.min(22, Math.max(0, Math.floor(Number(c.startHour))));
  const end = Math.min(23, Math.max(start + 1, Math.floor(Number(c.endHour))));
  const pr = (raw?.plans ?? {}) as Partial<DealPlanPrices>;
  const plans: DealPlanPrices = {
    monthly: Math.max(1, Math.round(Number(pr.monthly) || DEFAULT_DEALBOX.plans.monthly)),
    quarterly: Math.max(1, Math.round(Number(pr.quarterly) || DEFAULT_DEALBOX.plans.quarterly)),
    yearly: Math.max(1, Math.round(Number(pr.yearly) || Number(raw?.price) || DEFAULT_DEALBOX.plans.yearly)),
  };
  const memberDealIds = Array.isArray(c.memberDealIds) ? c.memberDealIds.filter((x): x is string => typeof x === "string").slice(0, 48) : [];
  const memberDiscountPct = Math.min(90, Math.max(1, Math.round(Number(c.memberDiscountPct) || DEFAULT_DEALBOX.memberDiscountPct)));
  return { enabled: Boolean(c.enabled), allDay: c.allDay !== false, startHour: start, endHour: end, plans, productIds: Array.isArray(c.productIds) ? c.productIds.slice(0, 12) : [], memberDealIds, memberDiscountPct };
}

/** Compute the member-only price for a product. Pass the full config and the product's regular selling price. */
export function memberPriceOf(cfg: Pick<DealBoxConfig, "memberDealIds" | "memberDiscountPct">, productId: string, regularPrice: number): number | null {
  if (!cfg.memberDealIds.includes(productId)) return null;
  return Math.max(1, Math.round(regularPrice * (1 - cfg.memberDiscountPct / 100)));
}

const IST = 5.5 * 3600e3;
const DAY = 86400e3;
/** (non-breaking spaces, so "8 PM – 10 PM" never splits across two lines) */
const h12 = (h: number) => `${h % 12 === 0 ? 12 : h % 12}\u00a0${h < 12 ? "AM" : "PM"}`;

/** "8 PM – 10 PM" */
export const magicLabel = (c: Pick<DealBoxConfig, "startHour" | "endHour"> & { allDay?: boolean }) => (c.allDay ? "24/7" : `${h12(c.startHour)}\u00a0–\u00a0${h12(c.endHour)}`);

/** Whether the magic hours are on right now, and how many ms until they end (if on) or next start (if off). */
export function magicState(c: Pick<DealBoxConfig, "startHour" | "endHour"> & { allDay?: boolean }, now = Date.now()): { live: boolean; msLeft: number } {
  if (c.allDay) return { live: true, msLeft: 0 };
  const dayStart = Math.floor((now + IST) / DAY) * DAY - IST; // today 00:00 IST, as a UTC timestamp
  const start = dayStart + c.startHour * 3600e3;
  const end = dayStart + c.endHour * 3600e3;
  if (now >= start && now < end) return { live: true, msLeft: end - now };
  return { live: false, msLeft: (now < start ? start : start + DAY) - now };
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}
