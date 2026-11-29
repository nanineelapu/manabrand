"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Panel } from "@/components/shared/blocks";
import { Button } from "@/components/ui/button";
import { Field, Input, SearchField, Select, Switch } from "@/components/ui/form";
import { saveSetting } from "@/lib/actions/manage";
import { useAct } from "@/lib/actions/use-act";
import { magicLabel, type DealBoxConfig } from "@/lib/magic-hours";
import { cn } from "@/lib/utils";

const HOURS = Array.from({ length: 24 }, (_, h) => ({ h, label: `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "AM" : "PM"}` }));

/** Admin → Deal Box: switch the section on/off, set the daily magic hours (India time), the pass price,
 *  today's picked products AND the member-only 50% off list. */
export function DealBoxManager({ initial, products }: { initial: DealBoxConfig; products: { id: string; name: string; category: string; price: number }[] }) {
  const [c, setC] = useState(initial);
  const [q, setQ] = useState("");
  const [qm, setQm] = useState("");
  const { act, busy } = useAct();
  const bad = !c.allDay && c.endHour <= c.startHour ? "The closing hour must be later than the opening hour." : "";
  const shown = products.filter((p) => !q || `${p.name} ${p.category}`.toLowerCase().includes(q.toLowerCase()));
  const shownMembers = products.filter((p) => !qm || `${p.name} ${p.category}`.toLowerCase().includes(qm.toLowerCase()));
  const togglePick = (id: string) => setC((s) => ({ ...s, productIds: s.productIds.includes(id) ? s.productIds.filter((x) => x !== id) : s.productIds.length >= 12 ? s.productIds : [...s.productIds, id] }));
  const toggleMember = (id: string) => setC((s) => ({ ...s, memberDealIds: s.memberDealIds.includes(id) ? s.memberDealIds.filter((x) => x !== id) : s.memberDealIds.length >= 48 ? s.memberDealIds : [...s.memberDealIds, id] }));

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <Panel title="Settings">
          <div className="space-y-5">
            <div className="flex items-center gap-3"><Switch label="Show the Deal Box on the home page" checked={c.enabled} onChange={(v) => setC({ ...c, enabled: v })} /><span className="text-sm font-medium">Show the Deal Box on the home page</span></div>
            <div className="flex items-center gap-3"><Switch label="Open 24/7" checked={c.allDay} onChange={(v) => setC({ ...c, allDay: v })} /><span className="text-sm font-medium">Open 24/7 (all day, every day)</span></div>
            <div className={cn("grid grid-cols-2 gap-4", c.allDay && "pointer-events-none opacity-45")} aria-disabled={c.allDay}>
              <Field label="Opens (India time)" htmlFor="db-s"><Select id="db-s" value={c.startHour} onChange={(e) => setC({ ...c, startHour: Number(e.target.value) })}>{HOURS.slice(0, 23).map((o) => <option key={o.h} value={o.h}>{o.label}</option>)}</Select></Field>
              <Field label="Closes (India time)" htmlFor="db-e" error={bad}><Select id="db-e" value={c.endHour} onChange={(e) => setC({ ...c, endHour: Number(e.target.value) })}>{HOURS.slice(1).map((o) => <option key={o.h} value={o.h}>{o.label}</option>)}</Select></Field>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="1 month (₹)" htmlFor="db-pm"><Input id="db-pm" inputMode="numeric" value={String(c.plans.monthly)} onChange={(e) => setC({ ...c, plans: { ...c.plans, monthly: Number(e.target.value.replace(/\D/g, "")) || 0 } })} /></Field>
              <Field label="3 months (₹)" htmlFor="db-pq"><Input id="db-pq" inputMode="numeric" value={String(c.plans.quarterly)} onChange={(e) => setC({ ...c, plans: { ...c.plans, quarterly: Number(e.target.value.replace(/\D/g, "")) || 0 } })} /></Field>
              <Field label="1 year (₹)" htmlFor="db-py"><Input id="db-py" inputMode="numeric" value={String(c.plans.yearly)} onChange={(e) => setC({ ...c, plans: { ...c.plans, yearly: Number(e.target.value.replace(/\D/g, "")) || 0 } })} /></Field>
            </div>
            <Field label="Member discount (%)" htmlFor="db-mdp" hint="Applied at checkout to the products you tick in “Member deals”. 1–90.">
              <Input id="db-mdp" inputMode="numeric" value={String(c.memberDiscountPct)} onChange={(e) => setC({ ...c, memberDiscountPct: Math.min(90, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 50)) })} />
            </Field>
            <p className="rounded-ctl bg-bg-subtle p-3 text-[13px] text-muted">Shoppers will see: <b className="text-fg">{c.allDay ? "Open 24/7" : `Opens every day, ${magicLabel(c)}`}</b> · <b className="text-fg">₹{c.plans.monthly} / 1 mo · ₹{c.plans.quarterly} / 3 mo · ₹{c.plans.yearly} / 1 yr</b>. Members get <b className="text-fg">{c.memberDiscountPct}% off</b> on the picked list.</p>
            <Button loading={busy} disabled={!!bad} onClick={() => act(() => saveSetting("dealbox", c as unknown as Record<string, unknown>), { success: "Deal Box saved", refresh: true })}>Save Deal Box</Button>
          </div>
        </Panel>

        <Panel title={`Picked products (${c.productIds.length}/12)`}>
          <SearchField value={q} onChange={setQ} placeholder="Search products" className="mb-3" />
          <p className="mb-3 text-[13px] text-muted">These appear under the Deal Box as “Today’s picks for members”.</p>
          <ul className="max-h-[26rem] divide-y divide-line overflow-y-auto rounded-ctl border border-line">
            {shown.map((p) => {
              const on = c.productIds.includes(p.id);
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => togglePick(p.id)} aria-pressed={on} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-bg-subtle">
                    <span className={cn("grid size-5 shrink-0 place-items-center rounded border", on ? "border-primary bg-primary text-primary-fg" : "border-line-strong")}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.name}</span><span className="text-xs text-muted">{p.category}</span></span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      {/* Member deals (50% off for pass holders) */}
      <Panel title={`Member deals · ${c.memberDiscountPct}% off (${c.memberDealIds.length}/48)`}>
        <SearchField value={qm} onChange={setQm} placeholder="Search products" className="mb-3" />
        <p className="mb-3 text-[13px] text-muted">Tick the products that active Deal Box members get <b className="text-fg">{c.memberDiscountPct}% off</b> on. The discount is applied at checkout only for shoppers with a valid pass; non-members see the regular price with a “Members get {c.memberDiscountPct}% off” hint. They appear in a rail under the Deal Box on the home page and on the dedicated /deal-box-deals page.</p>
        <ul className="grid max-h-[26rem] gap-0 overflow-y-auto rounded-ctl border border-line sm:grid-cols-2">
          {shownMembers.map((p) => {
            const on = c.memberDealIds.includes(p.id);
            const memberPrice = Math.max(1, Math.round(p.price * (1 - c.memberDiscountPct / 100)));
            return (
              <li key={p.id} className="border-b border-line sm:odd:border-r">
                <button type="button" onClick={() => toggleMember(p.id)} aria-pressed={on} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-bg-subtle">
                  <span className={cn("grid size-5 shrink-0 place-items-center rounded border", on ? "border-primary bg-primary text-primary-fg" : "border-line-strong")}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.name}</span><span className="text-xs text-muted">{p.category} · ₹{p.price} → <b className="text-primary">₹{memberPrice}</b></span></span>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
