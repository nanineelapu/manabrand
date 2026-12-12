"use client";

import { useEffect, useState } from "react";
import { Truck, Wallet } from "lucide-react";
import { getProductPricingContext } from "@/lib/actions/store";
import { MIN_WALLET_ORDER, walletToUse } from "@/lib/wallet";
import { AREA } from "@/lib/locale";
import { formatINR } from "@/lib/utils";
import { type CouponLite, useStoreData } from "./store-data";

/**
 * One server round-trip (instead of two racing fetches), one calm line under the price instead of
 * up to three stacked pills: the final "Best price" after every offer that applies (coupon + wallet),
 * plus a separate wallet-signup nudge when there's more to unlock.
 *
 * The savings line's height is reserved up front (from the coupon-only estimate, available
 * synchronously) so the async wallet balance never shifts the layout once it resolves — that
 * shift was the cause of the scroll jank right below this block (size selector, delivery card, etc).
 */
export function PricePerks({ productId, price }: { productId: string; price: number }) {
  const { coupons } = useStoreData();
  const [ctx, setCtx] = useState<{ walletBalance: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getProductPricingContext(productId).then((r) => { if (!cancelled) setCtx(r); }).catch(() => {});
    return () => { cancelled = true; };
  }, [productId]);

  const { afterCoupon, coupon } = pickBestCoupon(price, coupons);
  const balance = ctx?.walletBalance ?? 0;
  const walletUse = balance > 0 ? walletToUse(balance, afterCoupon, afterCoupon) : 0;
  const best = Math.max(0, afterCoupon - walletUse);
  const saved = price - best;
  const sources = [coupon?.code, walletUse > 0 ? "wallet" : null].filter(Boolean) as string[];

  // Signed-out / zero-balance shoppers could still save more by using the wallet — shown as a second,
  // separate line, never in place of the definitive best price above.
  const showNudge = price >= MIN_WALLET_ORDER && (ctx ? balance === 0 : true) && walletUse === 0;

  return (
    <div className="mt-2.5 space-y-1.5">
      {/* delivery line — plain text, not a loud pill */}
      <p className="flex items-center gap-1.5 text-[12.5px] text-muted">
        <Truck className="size-3.5 shrink-0" /> Super fast delivery · {AREA.town}
      </p>

      {/* the final price after every offer that applies — always shown, so shoppers see what they'll actually pay */}
      <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-success">
        <Wallet className="size-3.5 shrink-0" /> Best price {formatINR(best)}{saved > 0 && sources.length ? ` · with ${sources.join(" + ")}` : ""}
      </p>

      {/* secondary hint: more savings available if they use the wallet */}
      {showNudge && (
        <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-accent-soft-fg">
          <Wallet className="size-3.5 shrink-0" /> Save up to {formatINR(walletToUse(999, afterCoupon, afterCoupon))} more with your wallet
        </p>
      )}
    </div>
  );
}

/** The best coupon the shopper could use on a single-item order of this price. "Best" = the biggest actual rupee discount
 *  (percent coupons are capped by maxDiscount, flat coupons by the price). Shipping-type coupons don't change the item price. */
function pickBestCoupon(price: number, coupons: CouponLite[]): { afterCoupon: number; coupon: CouponLite | null } {
  let best: CouponLite | null = null;
  let bestOff = 0;
  for (const c of coupons) {
    if (c.type === "shipping") continue;
    if (price < c.minOrder) continue;
    const off = c.type === "percent"
      ? Math.min(c.maxDiscount ?? Infinity, Math.round((price * c.value) / 100))
      : Math.min(c.value, price);
    if (off > bestOff) { bestOff = off; best = c; }
  }
  return { afterCoupon: Math.max(0, price - bestOff), coupon: best };
}
