"use client";

import { useState } from "react";
import { Panel } from "@/components/shared/blocks";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { Plus, Trash2 } from "lucide-react";
import { DELIVERY_PROMISE, ZONES, type DeliveryZone } from "@/lib/delivery";
import { Tabs } from "@/components/ui/tabs";
import { saveSetting } from "@/lib/actions/manage";
import { useAct } from "@/lib/actions/use-act";
import type { SettingsData } from "@/lib/data";


function Row({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-4 py-3.5"><div className="min-w-0"><p className="text-sm font-medium">{title}</p>{desc && <p className="text-xs text-muted">{desc}</p>}</div>{children}</div>;
}

export function SettingsView({ initial }: { initial: SettingsData }) {
  const { act } = useAct();
  const [tab, setTab] = useState("general");
  const [g, setG] = useState({ name: initial.business.name, email: initial.business.supportEmail, phone: initial.business.supportPhone, gstin: initial.business.gstin ?? "" });
  const [pay, setPay] = useState({ upi: true, card: true, netbanking: true, cod: true, wallet: false, ...initial.payments });
  const [areas, setAreas] = useState(() => initial.shipping.areas.map((a) => ({ name: a.name, zone: a.zone as DeliveryZone, fee: String(a.fee) })));
  const [other, setOther] = useState({ otherFee: String(initial.shipping.otherFee), codFee: String(initial.shipping.codFee) });
  const setArea = (i: number, patch: Partial<{ name: string; zone: DeliveryZone; fee: string }>) => setAreas((l) => l.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const saveShipping = (e: React.FormEvent) => {
    e.preventDefault();
    const names = areas.map((a) => a.name.trim().toLowerCase());
    if (areas.some((a) => !a.name.trim() || a.fee === "")) { setErr((x) => ({ ...x, ship: "Every area needs a name and a delivery fee" })); return; }
    if (new Set(names).size !== names.length) { setErr((x) => ({ ...x, ship: "Two areas have the same name" })); return; }
    setErr((x) => ({ ...x, ship: "" }));
    act(() => saveSetting("shipping", { areas: areas.map((a) => ({ name: a.name.trim(), zone: a.zone, fee: Number(a.fee) })), otherFee: Number(other.otherFee || 0), codFee: Number(other.codFee || 0) }), { success: "Delivery areas updated", refresh: false });
  };
  const [commission, setCommission] = useState({
    default: String(initial.commission.default),
    women: String(initial.commission.women ?? 12),
    ethnic: String(initial.commission.ethnic ?? 10),
    footwear: String(initial.commission.footwear ?? 14),
  });
  const [err, setErr] = useState<Record<string, string>>({});

  const saveGeneral = (e: React.FormEvent) => {
    e.preventDefault(); const er: Record<string, string> = {};
    if (!g.name.trim()) er.name = "Required";
    if (!/^\S+@\S+\.\S+$/.test(g.email)) er.email = "Enter a valid email";
    if (!/^\d{2}[A-Z]{5}\d{4}[A-Z]\dZ\w$/.test(g.gstin)) er.gstin = "Enter a valid 15-character GSTIN";
    setErr(er); if (!Object.keys(er).length) act(() => saveSetting("business", { name: g.name, supportEmail: g.email, supportPhone: g.phone, gstin: g.gstin }), { success: "Settings saved", refresh: false });
  };

  return (
    <>
      <Tabs value={tab} onChange={setTab} className="mb-5" items={[{ value: "general", label: "General" }, { value: "payments", label: "Payments" }, { value: "shipping", label: "Shipping" }, { value: "commission", label: "Commission" }]} />

      {tab === "general" && (
        <Panel title="Business profile"><form onSubmit={saveGeneral} noValidate className="max-w-2xl space-y-4">
          <Field label="Legal name" htmlFor="s1" error={err.name}><Input id="s1" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} invalid={!!err.name} /></Field>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Support email" htmlFor="s2" error={err.email}><Input id="s2" type="email" value={g.email} onChange={(e) => setG({ ...g, email: e.target.value })} invalid={!!err.email} /></Field><Field label="Support phone" htmlFor="s3"><Input id="s3" value={g.phone} onChange={(e) => setG({ ...g, phone: e.target.value })} /></Field></div>
          <Field label="GSTIN" htmlFor="s4" error={err.gstin}><Input id="s4" value={g.gstin} onChange={(e) => setG({ ...g, gstin: e.target.value.toUpperCase() })} className="font-mono" invalid={!!err.gstin} /></Field>
          <Button type="submit">Save changes</Button>
        </form></Panel>
      )}

      {tab === "payments" && (
        <Panel title="Payment methods" padded={false}><div className="divide-y divide-line px-4 md:px-5">
          {([["upi", "UPI", "GPay, PhonePe, Paytm, BHIM"], ["card", "Credit & debit cards", "Visa, Mastercard, RuPay, Amex"], ["netbanking", "Net banking", "50+ banks"], ["cod", "Cash on delivery", "Handling fee applies"], ["wallet", "Wallets", "Paytm, Amazon Pay"]] as const).map(([k, t, d]) => (
            <Row key={k} title={t} desc={d}><Switch label={t} checked={pay[k]} onChange={(v) => act(() => saveSetting("payments", { ...pay, [k]: v }), { success: `${t} ${v ? "enabled" : "disabled"}`, refresh: false, onOk: () => setPay({ ...pay, [k]: v }) })} /></Row>
          ))}
        </div></Panel>
      )}

      {tab === "shipping" && (
        <Panel title="Delivery areas">
          <form className="max-w-3xl space-y-5" onSubmit={saveShipping}>
            <p className="text-sm text-muted">Every order is delivered {DELIVERY_PROMISE}. The delivery charge depends on the area the customer picks in their address — Ichapuram town, a nearby village, or another town. The charge is added at checkout and decided on the server, so it can’t be changed from the browser. Deal Box members always get free delivery, whatever the area.</p>
            {ZONES.map((z) => {
              const rows = areas.map((a, i) => ({ a, i })).filter(({ a }) => a.zone === z.zone);
              return (
                <div key={z.zone}>
                  <div className="mb-2 flex items-end justify-between gap-3">
                    <div><p className="text-sm font-semibold">{z.label}</p><p className="text-xs text-muted">{z.hint}</p></div>
                    <Button type="button" variant="outline" size="sm" onClick={() => setAreas((l) => [...l, { name: "", zone: z.zone, fee: z.zone === "town" ? "29" : "49" }])}><Plus className="size-4" /> Add</Button>
                  </div>
                  {rows.length === 0 && <p className="rounded-xl bg-bg-subtle px-3 py-2.5 text-xs text-muted">No areas here yet.</p>}
                  <ul className="space-y-2">
                    {rows.map(({ a, i }) => (
                      <li key={i} className="grid grid-cols-[1fr_110px_auto] items-center gap-2 sm:grid-cols-[1fr_150px_110px_auto]">
                        <Input aria-label="Area name" placeholder="Area / village name" value={a.name} onChange={(e) => setArea(i, { name: e.target.value })} />
                        <Select aria-label="Group" className="hidden sm:block" value={a.zone} onChange={(e) => setArea(i, { zone: e.target.value as DeliveryZone })}>{ZONES.map((o) => <option key={o.zone} value={o.zone}>{o.label}</option>)}</Select>
                        <Input aria-label="Delivery fee (₹)" inputMode="numeric" leading="₹" value={a.fee} onChange={(e) => setArea(i, { fee: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
                        <button type="button" aria-label={`Remove ${a.name || "area"}`} onClick={() => setAreas((l) => l.filter((_, j) => j !== i))} className="grid size-10 place-items-center rounded-full text-muted hover:bg-danger-bg hover:text-danger"><Trash2 className="size-4" /></button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <Field label="Any other place (₹)" htmlFor="h2" hint="Charged when a customer types a village that is not in the list above."><Input id="h2" inputMode="numeric" value={other.otherFee} onChange={(e) => setOther({ ...other, otherFee: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></Field>
              <Field label="Cash on delivery fee (₹)" htmlFor="h4" hint="0 = no extra charge for cash on delivery."><Input id="h4" inputMode="numeric" value={other.codFee} onChange={(e) => setOther({ ...other, codFee: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></Field>
            </div>
            {err.ship && <p role="alert" className="text-sm font-medium text-danger">{err.ship}</p>}
            <Button type="submit">Save delivery areas</Button>
          </form>
        </Panel>
      )}

      {tab === "commission" && (
        <Panel title="Marketplace commission"><form className="grid max-w-2xl gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => saveSetting("commission", { default: Number(commission.default), women: Number(commission.women), ethnic: Number(commission.ethnic), footwear: Number(commission.footwear) }), { success: "Commission rates updated", refresh: false }); }}>
          {([["default", "Default rate"], ["women", "Women"], ["ethnic", "Ethnic"], ["footwear", "Footwear"]] as const).map(([k, l]) => <Field key={k} label={`${l} (%)`} htmlFor={`cm-${k}`}><Input id={`cm-${k}`} inputMode="decimal" value={commission[k]} onChange={(e) => setCommission({ ...commission, [k]: e.target.value })} /></Field>)}
          <p className="text-xs text-muted sm:col-span-2">Per-seller overrides live on each seller’s profile.</p>
          <div className="sm:col-span-2"><Button type="submit">Save rates</Button></div>
        </form></Panel>
      )}
    </>
  );
}
