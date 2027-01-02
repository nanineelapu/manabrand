"use client";

import { useEffect, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { DeliveryAreaSheet, useDelivery } from "./delivery-area";

/** "Deliver to Ichapuram · ₹29 ▾" under the phone header on the home page; tap to pick another area. */
export function DeliverTo() {
  const { area, fee, member } = useDelivery();
  const [open, setOpen] = useState(false);
  // the header sticks to the top while you scroll, so this pill would float over the products; show it at the top of the page only
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY < 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <>
      {/* a solid white pill with pink text: readable on the dark banner and on every photo slide, no outline, nothing see-through */}
      <div className={`mx-auto mt-2 w-full max-w-[1380px] px-2 transition-all duration-200 lg:hidden ${atTop ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"}`} aria-hidden={!atTop}>
        <button type="button" onClick={() => setOpen(true)} aria-label="Change delivery area"
          className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white py-2 pl-3 pr-3.5 text-left text-[14px] font-bold text-primary shadow-[0_4px_14px_rgba(0,0,0,0.22)] transition-transform active:scale-[0.98]">
          <MapPin className="size-[18px] shrink-0" />
          <span className="truncate">Deliver to <b className="font-black">{area}</b> · {member ? "Free delivery" : formatINR(fee)} · 24 hrs</span>
          <ChevronDown className="size-[18px] shrink-0" />
        </button>
      </div>
      <DeliveryAreaSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
