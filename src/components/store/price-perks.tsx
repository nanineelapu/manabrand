"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Crown, Truck, Wallet } from "lucide-react";
import { getProductPricingContext } from "@/lib/actions/store";
import { MIN_WALLET_ORDER, walletToUse } from "@/lib/wallet";
import { AREA } from "@/lib/locale";
import { formatINR } from "@/lib/utils";
import { type CouponLite, useStoreData } from "./store-data";

/**
 * Replaces the old BestPrice + MemberPriceChip pair: one server round-trip (instead of two racing
 * fetches), one calm line under the price instead of up to three stacked pills. Priority when more
 * than one saving applies: Deal Box member price > best coupon/wallet price > plain delivery line.
 */
export function PricePerks({ productId, price }: { productId: string; price: number }) {
  const { coupons } = useStoreData();
  const [ctx, setCtx] = useState<{ walletBalance: number; memberDeal: { eligible: boolean; discountPct: number; active: boolean } } | null>(null);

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

  const memberDeal = ctx?.memberDeal;
  const memberPrice = memberDeal?.eligible ? Math.max(1, Math.round(price * (1 - memberDeal.discountPct / 100))) : null;

  return (
    <div className="mt-2.5 space-y-1.5">
      {/* delivery line — plain text, not a loud pill */}
      <p className="flex items-center gap-1.5 text-[12.5px] text-muted">
        <Truck className="size-3.5 shrink-0" /> Super fast delivery · {AREA.town}
      </p>

      {/* at most ONE savings line: member price wins, then best coupon/wallet price, else nothing */}
      {memberDeal?.eligible && memberPrice !== null ? (
        memberDeal.active ? (
          <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-primary">
            <Crown className="size-3.5 shrink-0" strokeWidth={2.4} /> Your member price {formatINR(memberPrice)} · {memberDeal.discountPct}% off at checkout
          </p>
        ) : (
          <Link href="/#dealbox-heading" className="flex items-center gap-1.5 text-[12.5px] font-semibold text-primary hover:underline">
            <Crown className="size-3.5 shrink-0" strokeWidth={2.4} /> Members pay {formatINR(memberPrice)} · join Deal Box
          </Link>
        )
      ) : saved > 0 ? (
        <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-success">
          <Wallet className="size-3.5 shrink-0" /> Best price {formatINR(best)}{sources.length ? ` · with ${sources.join(" + ")}` : ""}
        </p>
      ) : price >= MIN_WALLET_ORDER && balance === 0 && ctx ? (
        <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-accent-soft-fg">
          <Wallet className="size-3.5 shrink-0" /> Save up to {formatINR(walletToUse(999, afterCoupon, afterCoupon))} with your wallet
        </p>
      ) : null}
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
