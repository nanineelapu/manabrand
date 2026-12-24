import type { CartLine } from "@/lib/stores";
import type { CouponLite, ProductLite } from "@/components/store/store-data";
import { unitsOf } from "@/lib/stock";

/** Free delivery by order value is switched off (the value is never reached). Keep in step with settings.shipping.freeAbove. */
export const FREE_SHIPPING_AT = 9_999_999;
export const SHIPPING_FEE = 49;
export const COD_FEE = 40;

export interface PricedLine extends CartLine { product: ProductLite; colorHex: string; colorImage?: string; lineTotal: number; lineMrp: number }

/** `isMember`: the shopper has an active Mana Deal Box pass — waives the standard delivery fee,
 *  same as the server's place_order does at checkout (see supabase/migrations/..._dealbox_free_delivery.sql).
 *  Express delivery and COD fees are separate line items and are not affected. */
export function priceCart(lines: CartLine[], byId: Map<string, ProductLite>, coupons: CouponLite[], couponCode: string | null, isMember = false) {
  const priced: PricedLine[] = lines.flatMap((l) => {
    const product = byId.get(l.productId);
    if (!product) return [];
    const matched = product.colors?.find((c) => c.name === l.color);
    const colorHex = matched?.hex ?? product.colors?.[0]?.hex ?? "#d9d3c7";
    const colorImage = matched?.images?.[0];
    const unitPrice = matched?.price ?? product.price;
    const unitMrp = matched?.mrp ?? product.mrp;
    return [{ ...l, product, colorHex, colorImage, lineTotal: unitPrice * l.qty, lineMrp: unitMrp * l.qty }];
  });
  const subtotal = priced.reduce((a, b) => a + b.lineTotal, 0);
  const mrpTotal = priced.reduce((a, b) => a + b.lineMrp, 0);
  const coupon = couponCode ? coupons.find((c) => c.code === couponCode) : undefined;
  let discount = 0;
  let couponError: string | null = null;
  if (coupon) {
    if (subtotal < coupon.minOrder) couponError = `Add ₹${coupon.minOrder - subtotal} more to use ${coupon.code}`;
    else if (coupon.type === "percent") discount = Math.min(coupon.maxDiscount ?? Infinity, Math.round((subtotal * coupon.value) / 100));
    else if (coupon.type === "flat") discount = coupon.value;
  }
  const freeShip = isMember || subtotal - discount >= FREE_SHIPPING_AT || (coupon?.type === "shipping" && !couponError);
  const shipping = priced.length === 0 ? 0 : freeShip ? 0 : SHIPPING_FEE;
  const total = Math.max(0, subtotal - discount + shipping);
  return {
    lines: priced, count: priced.reduce((a, b) => a + b.qty, 0), subtotal, mrpTotal, savings: mrpTotal - subtotal,
    discount: couponError ? 0 : discount, couponError, coupon: couponError ? undefined : coupon, shipping, total,
    toFreeShipping: Math.max(0, FREE_SHIPPING_AT - (subtotal - discount)),
  };
}


/** What is wrong (or tight) with a bag line: sold out / too many blocks checkout; "only 2 left" is a nudge. */
export function stockIssue(l: PricedLine): { blocking: boolean; text: string } | null {
  if (l.product.stock?.[l.size] === undefined) return null;
  const have = unitsOf(l.product, l.color, l.size);
  if (have === 0) return { blocking: true, text: `Sold out in ${l.color ? `${l.color}, ` : ""}this size — remove it to continue.` };
  if (l.qty > have) return { blocking: true, text: `Only ${have} left — lower the quantity to continue.` };
  if (have <= 3) return { blocking: false, text: `Only ${have} left` };
  return null;
}
