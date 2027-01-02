"use client";

import { useEffect, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { DeliveryAreaSheet, useDelivery } from "./delivery-area";

/** "Deliver to Ichapuram · ₹29 ▾" under the phone header on the home page; tap to pick another area. */
export function DeliverTo() {
  const { area, fee, member } = useDelivery();
  const [open, setOpen] = useState(false);
  // At the top of the page the line is a frosted-glass pill. Once you scroll, the glass switches OFF (fully transparent) but the text stays, so the address is always in view.
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY < 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <>
      {/* placed under the header bar and floating over the page: it adds NO height to the header, so the banner still starts at the very top of the screen */}
      <div className="absolute inset-x-0 top-full mx-auto mt-1.5 w-full max-w-[1380px] px-2.5 lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Change delivery area"
          className={`inline-flex max-w-full items-center gap-1.5 rounded-full py-2 pl-3 pr-3.5 text-left text-[14px] font-extrabold text-black transition-all duration-300 active:scale-[0.98] ${atTop
            ? "bg-white/55 shadow-[0_6px_20px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.55)] backdrop-blur-xl backdrop-saturate-150"
            : "bg-transparent shadow-none backdrop-blur-none [text-shadow:0_0_8px_rgba(255,255,255,0.9),0_0_2px_rgba(255,255,255,0.7)]"}`}>
          <MapPin className="size-[18px] shrink-0 text-primary" />
          <span className="truncate">Deliver to <b className="font-black">{area}</b> · {member ? "Free delivery" : formatINR(fee)} · 24 hrs</span>
          <ChevronDown className="size-[18px] shrink-0" />
        </button>
      </div>
      <DeliveryAreaSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
