"use client";

import { useEffect, useState } from "react";
import Link from "@/components/ui/link";
import { ArrowRight, Clock, Crown, Gift, Truck, Wallet } from "lucide-react";
import { clock, magicLabel, magicState, type DealBoxConfig } from "@/lib/magic-hours";

/**
 * The two thin offer rows — "Open 24/7 · ₹500 welcome wallet" and "Free delivery for members · Cash on Delivery".
 * They used to sit under the category circles at the top of the home page; now they follow "Today's Edits" as one rounded card
 * (same corner shape as the edit cards).
 */
export function DealStrips({ dealBox }: { dealBox: DealBoxConfig }) {
  return (
    <section aria-label="Offers" data-round className="bg-white">
      <div className="container-page py-2 md:py-3">
        <div className="overflow-hidden rounded-[12px] border border-line sm:rounded-[14px]">
          <DealBoxStrip dealBox={dealBox} />
          {/* honest offer strip — single line, no wrap */}
          <div className="border-t border-black/[0.06] bg-gradient-to-r from-primary/5 via-white to-primary/5">
            <div className="flex items-center justify-center gap-4 whitespace-nowrap px-3 py-2 text-center text-[11px] font-semibold text-black/70 sm:gap-6 sm:text-[12.5px]">
              <span className="inline-flex items-center gap-1.5"><Truck className="size-3.5 text-primary" /> Free delivery for members</span>
              <span aria-hidden className="text-black/20">·</span>
              <span className="inline-flex items-center gap-1.5"><Wallet className="size-3.5 text-primary" /> Cash on Delivery</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function DealBoxStrip({ dealBox }: { dealBox: DealBoxConfig }) {
  const [st, setSt] = useState<{ live: boolean; msLeft: number } | null>(null);

  useEffect(() => {
    if (dealBox.allDay) return;
    const tick = () => setSt(magicState(dealBox));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [dealBox]);

  if (!dealBox.enabled) return null;

  const allDay = dealBox.allDay;
  const live = allDay || (st?.live ?? false);
  const msLeft = st?.msLeft ?? 0;
  const label = magicLabel(dealBox);

  const eyebrow = allDay
    ? "Welcome gift"
    : live
      ? "Deal Box · live now"
      : "Deal Box opens in";

  const headline = allDay
    ? "Open 24/7 · ₹500 welcome wallet"
    : live
      ? "Members-only deals · ends soon"
      : `Daily magic hours · ${label}`;

  const cta = allDay || !live ? "Join now" : "Shop deals";

  const countdownText = !allDay && !live && st ? clock(msLeft) : !allDay && live && st ? clock(msLeft) : null;

  return (
    <Link
      href="/#dealbox-heading"
      aria-label={`${eyebrow}: ${headline}`}
      className="flex items-center gap-2 border-t border-black/[0.06] bg-primary/[0.04] px-3 py-1.5 sm:px-4"
    >
      {allDay ? <Gift className="size-4 shrink-0 text-primary" strokeWidth={2.2} /> : live ? <Crown className="size-4 shrink-0 text-primary" strokeWidth={2.4} /> : <Clock className="size-4 shrink-0 text-primary" strokeWidth={2.2} />}

      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-black sm:text-[12.5px]">
        {countdownText ? (
          <>
            <span className="font-bold text-primary tabular">{countdownText}</span>
            <span className="ml-1 text-black/60">{live ? "left · members only" : `· opens daily ${magicLabel(dealBox)}`}</span>
          </>
        ) : (
          headline
        )}
      </span>

      <span className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-bold text-primary hover:underline">
        {cta} <ArrowRight className="size-3" strokeWidth={2.4} />
      </span>
    </Link>
  );
}
