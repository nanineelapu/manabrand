"use client";

import { useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Sheet } from "@/components/ui/sheet";
import { AREA, OUT_OF_AREA, inServiceArea } from "@/lib/locale";
import { useMounted } from "@/lib/stores/hydrate";

const KEY = "mana-pincode";
const label = (pin: string) => (pin === AREA.pincode ? `${AREA.town} ${pin}` : pin);

/** "Deliver to Ichapuram 532312 ▾" under the phone header on the home page; tap to check another pincode. */
export function DeliverTo() {
  const mounted = useMounted();
  // read once on the client; until `mounted` the server's default is shown, so there is no hydration mismatch
  const [pin, setPin] = useState<string>(() => { try { const s = typeof window === "undefined" ? null : localStorage.getItem(KEY); return s && inServiceArea(s) ? s : AREA.pincode; } catch { return AREA.pincode; } });
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");

  const save = () => {
    if (!/^\d{6}$/.test(draft)) { setErr("Enter a valid 6-digit pincode"); return; }
    if (!inServiceArea(draft)) { setErr(OUT_OF_AREA); return; }
    setPin(draft); setOpen(false); setErr("");
    try { localStorage.setItem(KEY, draft); } catch { /* private mode */ }
  };

  return (
    <>
      <button type="button" onClick={() => { setDraft(""); setErr(""); setOpen(true); }} aria-label="Change delivery pincode"
        className="mx-auto mt-1.5 flex w-full max-w-[1380px] items-center gap-1.5 px-1.5 text-left text-[13px] text-fg lg:hidden">
        <MapPin className="size-4 shrink-0 text-accent" />
        <span className="truncate">Deliver to <b className="font-semibold">{mounted ? label(pin) : label(AREA.pincode)}</b></span>
        <ChevronDown className="size-4 shrink-0 text-muted" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} side="dialog" title="Delivery pincode" description="We deliver in Ichapuram and the nearby towns and villages of Srikakulam district.">
        <form className="space-y-3 pt-1" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Field label="Pincode" htmlFor="dt-pin" error={err}><Input id="dt-pin" inputMode="numeric" maxLength={6} autoFocus value={draft} placeholder={AREA.pincode} tabFill onChange={(e) => { setDraft(e.target.value.replace(/\D/g, "")); setErr(""); }} invalid={!!err} /></Field>
          <Button type="submit" className="w-full">Check delivery</Button>
        </form>
      </Sheet>
    </>
  );
}
