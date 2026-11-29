"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Crown } from "lucide-react";
import { getMemberDealContext } from "@/lib/actions/store";
import { formatINR } from "@/lib/utils";

/** "Members pay ₹X (50% off)" chip under the product price. Renders only when the admin has flagged
 *  this product as a member deal. Members get a bold pink pill; non-members get a soft one with a "Join" link. */
export function MemberPriceChip({ productId, price }: { productId: string; price: number }) {
  const [state, setState] = useState<{ eligible: boolean; active: boolean; pct: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await getMemberDealContext(productId);
      if (!cancelled) setState({ eligible: r.eligible, active: r.active, pct: r.discountPct });
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [productId]);

  if (!state || !state.eligible) return null;
  const memberPrice = Math.max(1, Math.round(price * (1 - state.pct / 100)));

  if (state.active) {
    return (
      <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold text-white">
        <Crown className="size-3.5" strokeWidth={2.6} /> Your member price {formatINR(memberPrice)}
        <span className="font-normal text-white/80"> · {state.pct}% off at checkout</span>
      </span>
    );
  }

  return (
    <Link href="/#dealbox-heading" className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/15">
      <Crown className="size-3.5" strokeWidth={2.4} /> Members pay {formatINR(memberPrice)} · join Deal Box
    </Link>
  );
}
