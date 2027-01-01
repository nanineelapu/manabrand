"use client";

import { useEffect, useState } from "react";
import { Check, Clock, MapPin } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { getDealBoxPass } from "@/lib/actions/store";
import { hasLoginCookie } from "@/lib/supabase/has-login";
import type { DealPlan } from "@/lib/magic-hours";
import { DELIVERY_PROMISE, OTHER_AREA, deliveryFee, findArea, localArea } from "@/lib/delivery";
import { useDeliveryArea } from "@/lib/stores";
import { useMounted } from "@/lib/stores/hydrate";
import { cn, formatINR } from "@/lib/utils";
import { useStoreData } from "./store-data";

export interface DealBoxPassInfo { active: boolean; plan: DealPlan | null; expiresAt: string | null }
const NO_PASS: DealBoxPassInfo = { active: false, plan: null, expiresAt: null };

/** Module-level cache: one Deal Box pass check per page load, shared by every component that needs it (delivery price, the Deal Box section). */
let passCache: DealBoxPassInfo | null = null;
let passAsk: Promise<void> | null = null;   // a request already on its way: every component on the page waits for the same one
const passListeners = new Set<(p: DealBoxPassInfo) => void>();
/** Tell every component about a pass that was just bought, without another server call. */
export function rememberDealBoxPass(p: DealBoxPassInfo) { passCache = p; passListeners.forEach((l) => l(p)); }

/**
 * The shopper's Deal Box pass. Only a logged-in browser asks the server; an anonymous visitor (most traffic) gets "no pass" without any request.
 * (That request used to run on EVERY page view for everybody, and it kept the home page from being saved and reused.)
 */
export function useDealBoxPass(): DealBoxPassInfo {
  const [pass, setPass] = useState<DealBoxPassInfo | null>(passCache);
  useEffect(() => {
    passListeners.add(setPass);
    if (!passCache || (passCache === NO_PASS && hasLoginCookie())) {   // not asked yet, or they logged in since the last answer
      if (!hasLoginCookie()) passCache = NO_PASS;
      else {
        passAsk ??= getDealBoxPass().then((r) => { passCache = r; passListeners.forEach((l) => l(r)); }).catch(() => {}).finally(() => { passAsk = null; });
      }
    }
    return () => { passListeners.delete(setPass); };
  }, []);
  return pass ?? NO_PASS;
}

export function useDealBoxMember() { return useDealBoxPass().active; }

/** Where the shopper is ordering to and what delivery there costs. Until the page has mounted it shows the default (Ichapuram) so server and browser markup match. */
export function useDelivery() {
  const { shipping } = useStoreData();
  const mounted = useMounted();
  const stored = useDeliveryArea((s) => s.area);
  const setArea = useDeliveryArea((s) => s.setArea);
  const area = mounted ? stored : "Ichapuram";
  const listed = findArea(shipping, area);
  const member = useDealBoxMember();
  const areaFee = deliveryFee(shipping, area);
  // `fee` is what this shopper pays: Deal Box members never pay delivery. `areaFee` is the area's normal charge.
  return { shipping, area: listed?.name ?? OTHER_AREA, fee: member ? 0 : areaFee, areaFee, member, setArea, codFee: shipping.codFee };
}

/** Pick the area orders go to — each area shows what delivery costs there. */
export function DeliveryAreaSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { shipping, area, setArea, member } = useDelivery();
  const choose = (name: string) => { setArea(name); onClose(); };
  return (
    <Sheet open={open} onClose={onClose} side="dialog" title="Where should we deliver?" description={`Delivery is ${DELIVERY_PROMISE}. The charge depends on your area.`}>
      {member && <p className="mb-3 rounded-xl bg-success-bg px-3.5 py-2.5 text-[13px] font-semibold text-success">Deal Box member: delivery is free to every area. The charges below are for non-members.</p>}
      <ul className="space-y-2">
        <AreaRow name={localArea(shipping).name} fee={localArea(shipping).fee} on={area === localArea(shipping).name} onPick={() => choose(localArea(shipping).name)} />
        <AreaRow name={OTHER_AREA} fee={shipping.otherFee} on={area === OTHER_AREA} onPick={() => choose(OTHER_AREA)} />
      </ul>
      <p className="mt-3 text-xs font-medium text-muted">Choosing another city or village? Type its name in your address — the charge shown here is added automatically.</p>
    </Sheet>
  );
}

function AreaRow({ name, fee, on, onPick }: { name: string; fee: number; on: boolean; onPick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onPick} aria-pressed={on}
        className={cn("flex w-full items-center gap-3 rounded-xl border-2 px-3.5 py-3 text-left text-sm transition-colors", on ? "border-neutral-950 bg-neutral-50" : "border-line hover:border-neutral-400")}>
        <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", on ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-400")}>{on && <Check className="size-3" strokeWidth={3} />}</span>
        <span className="min-w-0 flex-1 font-semibold">{name}</span>
        <span className="font-bold tabular-nums">{formatINR(fee)}</span>
      </button>
    </li>
  );
}

/** "Delivery to Ichapuram · ₹29 · Change" — a small line that opens the picker. */
export function DeliveryLine({ className, showTime = true }: { className?: string; showTime?: boolean }) {
  const { area, fee, member } = useDelivery();
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] font-semibold text-fg", className)}>
        <MapPin className="size-4 shrink-0" />
        <span>Delivery to {area} · {member ? <b className="text-success">Free · Deal Box</b> : formatINR(fee)}{showTime && <> · <Clock className="-mt-0.5 inline size-3.5" /> {DELIVERY_PROMISE}</>}</span>
        <button type="button" onClick={() => setOpen(true)} className="font-bold underline underline-offset-4">Change</button>
      </p>
      <DeliveryAreaSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
