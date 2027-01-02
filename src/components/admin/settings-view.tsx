"use client";

import { useState } from "react";
import { Panel } from "@/components/shared/blocks";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { DELIVERY_PROMISE, localArea } from "@/lib/delivery";
import { Tabs } from "@/components/ui/tabs";
import { saveSetting } from "@/lib/actions/manage";
import { PromoCard } from "@/components/store/promo-popup";
import { MaintenancePage } from "@/components/store/maintenance-page";
import { normalizeMaintenance, type MaintenanceConfig } from "@/lib/maintenance";
import { PROMO_PRESETS, normalizePromo, type PromoConfig, type PromoFrequency } from "@/lib/promo";
import { fileExt, uploadPublicImage, validateImage } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { toast } from "@/lib/stores";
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
  const local = localArea(initial.shipping);
  const [fees, setFees] = useState({ localFee: String(local.fee), otherFee: String(initial.shipping.otherFee), codFee: String(initial.shipping.codFee) });
  const saveShipping = (e: React.FormEvent) => {
    e.preventDefault();
    if (fees.localFee === "" || fees.otherFee === "") { setErr((x) => ({ ...x, ship: "Enter a delivery fee for both" })); return; }
    setErr((x) => ({ ...x, ship: "" }));
    act(() => saveSetting("shipping", { areas: [{ name: local.name, zone: "town", fee: Number(fees.localFee) }], otherFee: Number(fees.otherFee), codFee: Number(fees.codFee || 0) }), { success: "Delivery charges updated", refresh: false });
  };
  const [promo, setPromo] = useState<PromoConfig>(initial.promo);
  const setP = (patch: Partial<PromoConfig>) => setPromo((p) => ({ ...p, ...patch }));
  const [uploading, setUploading] = useState(false);
  const pickPromoPhoto = async (file: File | undefined) => {
    if (!file) return;
    const bad = validateImage(file); if (bad) { toast.error(bad); return; }
    if (!isSupabaseConfigured()) { toast.info("Photo uploads work once Supabase is connected"); return; }
    setUploading(true);
    try { setP({ image: await uploadPublicImage("banners", `popup/${crypto.randomUUID()}.${fileExt(file)}`, file) }); toast.success("Photo added — press Save sale popup to publish it"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed"); }
    finally { setUploading(false); }
  };
  const savePromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (promo.enabled && !promo.big.trim() && !promo.title.trim()) { setErr((x) => ({ ...x, promo: "Add the big offer text or a headline" })); return; }
    if (promo.startsOn && promo.endsOn && promo.endsOn < promo.startsOn) { setErr((x) => ({ ...x, promo: "The end date is before the start date" })); return; }
    setErr((x) => ({ ...x, promo: "" }));
    const clean = normalizePromo(promo)!;
    act(() => saveSetting("promo", clean as unknown as Record<string, unknown>), { success: clean.enabled ? "Sale popup saved — it is live on the home page" : "Sale popup saved (switched off)", refresh: false, onOk: () => setPromo(clean) });
  };
  const [maint, setMaint] = useState<MaintenanceConfig>(initial.maintenance);
  const saveMaint = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeMaintenance(maint);
    act(() => saveSetting("maintenance", clean as unknown as Record<string, unknown>), { success: clean.enabled ? "Maintenance mode is ON — shoppers now see the “adding products” page" : "Maintenance mode is OFF — the shop is open", refresh: true, onOk: () => setMaint(clean) });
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
      <Tabs value={tab} onChange={setTab} className="mb-5" items={[{ value: "general", label: "General" }, { value: "payments", label: "Payments" }, { value: "shipping", label: "Shipping" }, { value: "popup", label: "Sale popup" }, { value: "maintenance", label: "Maintenance" }, { value: "commission", label: "Commission" }]} />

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
        <Panel title="Delivery charges">
          <form className="max-w-2xl space-y-5" onSubmit={saveShipping}>
            <p className="text-sm text-muted">Every order is delivered {DELIVERY_PROMISE}. There are two prices: one for {local.name}, and one for every other city or village. Customers pick one at checkout; for another place they type its name and the charge is added automatically. It is decided on the server, so it can’t be changed from the browser. Deal Box members always get free delivery.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`${local.name} (₹)`} htmlFor="h1" hint="Delivery inside the town."><Input id="h1" inputMode="numeric" leading="₹" value={fees.localFee} onChange={(e) => setFees({ ...fees, localFee: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></Field>
              <Field label="Other city / village (₹)" htmlFor="h2" hint="Any place outside the town — the customer types the name."><Input id="h2" inputMode="numeric" leading="₹" value={fees.otherFee} onChange={(e) => setFees({ ...fees, otherFee: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></Field>
            </div>
            <Field label="Cash on delivery fee (₹)" htmlFor="h4" hint="0 = no extra charge for cash on delivery."><Input id="h4" inputMode="numeric" leading="₹" className="sm:max-w-[200px]" value={fees.codFee} onChange={(e) => setFees({ ...fees, codFee: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></Field>
            {err.ship && <p role="alert" className="text-sm font-medium text-danger">{err.ship}</p>}
            <Button type="submit">Save delivery charges</Button>
          </form>
        </Panel>
      )}

      {tab === "maintenance" && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
          <Panel title="Maintenance mode">
            <form className="max-w-2xl space-y-5" onSubmit={saveMaint} noValidate>
              <p className="text-sm text-muted">Use this when the client wants the shop paused for a while — adding products, changing prices, setting up a campaign. Instead of the shop, every shopper sees a friendly <b className="text-fg">“we’re adding new products, please wait”</b> page with your WhatsApp and phone number. <b className="text-fg">This admin panel and the seller panel keep working</b>, and you can still look at the real shop with “Preview the shop”.</p>
              <Row title="Show the “adding products” page to shoppers" desc={maint.enabled ? "ON — the shop is closed to shoppers as soon as you press Save." : "OFF — the shop is open."}><Switch label="Maintenance mode" checked={maint.enabled} onChange={(v) => setMaint({ ...maint, enabled: v })} /></Row>
              <Field label="Heading" htmlFor="mt-title"><Input id="mt-title" maxLength={80} value={maint.title} onChange={(e) => setMaint({ ...maint, title: e.target.value })} /></Field>
              <Field label="Message" htmlFor="mt-msg"><Textarea id="mt-msg" rows={3} maxLength={260} value={maint.message} onChange={(e) => setMaint({ ...maint, message: e.target.value })} /></Field>
              <Field label="When will it be back? (optional)" htmlFor="mt-back" hint="For example: Back around 6 PM today. Leave empty to show nothing."><Input id="mt-back" maxLength={60} value={maint.backAt} onChange={(e) => setMaint({ ...maint, backAt: e.target.value })} /></Field>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit">{maint.enabled ? "Save and close the shop" : "Save (shop stays open)"}</Button>
                {/* a plain link on purpose: /api/preview is a route that sets a cookie and redirects, not a page */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/api/preview" target="_blank" rel="noopener" className="inline-flex h-10 items-center border-2 border-line-strong px-4 text-sm font-bold hover:bg-bg-subtle">Preview the shop (admin only)</a>
              </div>
              <p className="text-xs text-muted">It can take up to 2 minutes for the change to reach every shopper, because product lists are kept briefly. Orders already paid are not affected. Payments that a shopper started just before you switched it on will still complete.</p>
            </form>
          </Panel>
          <div className="lg:sticky lg:top-20">
            <p className="mb-2 text-sm font-medium">What shoppers will see</p>
            <div className="max-h-[680px] overflow-hidden"><MaintenancePage config={normalizeMaintenance({ ...maint, enabled: true })} preview /></div>
          </div>
        </div>
      )}

      {tab === "popup" && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <Panel title="Home-page sale popup">
            <form className="max-w-2xl space-y-5" onSubmit={savePromo} noValidate>
              <p className="text-sm text-muted">A banner that opens a few seconds after the home page loads, with a button that takes shoppers to the offer. They can close it and carry on shopping. Change the wording here whenever the festival changes — New Year, Pongal, Diwali — no developer needed.</p>
              <Row title="Show the popup" desc="Switch off to hide it from the home page."><Switch label="Show the sale popup" checked={promo.enabled} onChange={(v) => setP({ enabled: v })} /></Row>
              <div>
                <p className="mb-2 text-sm font-medium">Start from a ready-made offer</p>
                <div className="flex flex-wrap gap-2">{PROMO_PRESETS.map((pr) => <Button key={pr.label} type="button" variant="outline" size="sm" onClick={() => setP(pr.values)}>{pr.label}</Button>)}</div>
                <p className="mt-1.5 text-xs text-muted">Fills in the wording and colours below — you can edit anything afterwards.</p>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Photo across the top</p>
                <div className="flex flex-wrap items-center gap-3">
                  {promo.image ? <span role="img" aria-label="Popup photo" className="block h-16 w-32 rounded-md border border-line bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(promo.image)})` }} /> : <span className="grid h-16 w-32 place-items-center rounded-md border border-dashed border-line-strong px-2 text-center text-[11px] text-muted">Using photos of your newest products</span>}
                  <label className="inline-flex h-10 cursor-pointer items-center rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-bg-subtle">
                    {uploading ? "Uploading…" : promo.image ? "Change photo" : "Upload photo"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(e) => { void pickPromoPhoto(e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                  {promo.image && <Button type="button" variant="ghost" size="sm" onClick={() => setP({ image: "" })}>Remove</Button>}
                </div>
                <p className="mt-1.5 text-xs text-muted">A wide photo works best (about 1200×500 px, JPG or PNG, under 5 MB). Only use photos you own or have a licence for — stock photos with a watermark must not be used. With no photo, the popup shows real photos of your newest products.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Small heading" htmlFor="pp-eyebrow" hint="e.g. New Year Sale"><Input id="pp-eyebrow" maxLength={40} value={promo.eyebrow} onChange={(e) => setP({ eyebrow: e.target.value })} /></Field>
                <Field label="Big offer text" htmlFor="pp-big" hint="e.g. 50% OFF"><Input id="pp-big" maxLength={24} value={promo.big} onChange={(e) => setP({ big: e.target.value })} /></Field>
              </div>
              <Field label="Headline" htmlFor="pp-title"><Input id="pp-title" maxLength={90} value={promo.title} onChange={(e) => setP({ title: e.target.value })} /></Field>
              <Field label="Message" htmlFor="pp-sub"><Textarea id="pp-sub" rows={3} maxLength={220} value={promo.subtitle} onChange={(e) => setP({ subtitle: e.target.value })} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Button text" htmlFor="pp-cta"><Input id="pp-cta" maxLength={32} value={promo.cta} onChange={(e) => setP({ cta: e.target.value })} /></Field>
                <Field label="Button opens" htmlFor="pp-href" hint="/sale, /new, /women … or a full https:// link"><Input id="pp-href" value={promo.href} onChange={(e) => setP({ href: e.target.value })} /></Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Opens after (seconds)" htmlFor="pp-delay" hint="After the home page loads."><Input id="pp-delay" inputMode="numeric" value={String(promo.delaySec)} onChange={(e) => setP({ delaySec: Number(e.target.value.replace(/\D/g, "").slice(0, 2) || 0) })} /></Field>
                <Field label="How often" htmlFor="pp-freq"><Select id="pp-freq" value={promo.frequency} onChange={(e) => setP({ frequency: e.target.value as PromoFrequency })}><option value="session">Once per visit</option><option value="day">Once a day</option><option value="always">Every time the home page opens</option></Select></Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Show from (optional)" htmlFor="pp-from"><Input id="pp-from" type="date" value={promo.startsOn} onChange={(e) => setP({ startsOn: e.target.value })} /></Field>
                <Field label="Stop after (optional)" htmlFor="pp-to" hint="The popup hides itself after this day."><Input id="pp-to" type="date" value={promo.endsOn} onChange={(e) => setP({ endsOn: e.target.value })} /></Field>
              </div>
              {err.promo && <p role="alert" className="text-sm font-medium text-danger">{err.promo}</p>}
              <Button type="submit">Save sale popup</Button>
            </form>
          </Panel>
          <div className="lg:sticky lg:top-20">
            <p className="mb-2 text-sm font-medium">Preview</p>
            <div className="rounded-3xl bg-neutral-900/90 p-5"><PromoCard promo={promo} preview /></div>
            {!promo.enabled && <p className="mt-2 text-xs text-muted">The popup is switched off, so shoppers won’t see it.</p>}
          </div>
        </div>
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
