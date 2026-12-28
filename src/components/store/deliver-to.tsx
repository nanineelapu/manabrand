"use client";

import { useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { DeliveryAreaSheet, useDelivery } from "./delivery-area";

/** "Deliver to Ichapuram · ₹29 ▾" under the phone header on the home page; tap to pick another area. */
export function DeliverTo() {
  const { area, fee, member } = useDelivery();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Change delivery area"
        className="mx-auto mt-1.5 flex w-full max-w-[1380px] items-center gap-1.5 px-1.5 text-left text-[13px] text-fg lg:hidden">
        <MapPin className="size-4 shrink-0 text-accent" />
        <span className="truncate">Deliver to <b className="font-semibold">{area}</b> · {member ? "Free delivery" : formatINR(fee)} · 24 hrs</span>
        <ChevronDown className="size-4 shrink-0 text-muted" />
      </button>
      <DeliveryAreaSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
