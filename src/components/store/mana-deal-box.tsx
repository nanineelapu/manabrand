"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowRight, Check, Clock, Crown, Gift, Lock, Shield, Truck, X, Zap } from "lucide-react";
import { SectionHeader } from "@/components/ui/display";
import { clock, magicLabel, magicState, PLAN_LABEL, type DealBoxConfig, type DealPlan } from "@/lib/magic-hours";
import { ProductRail } from "@/components/store/product-card";
import { confirmDealBoxPayment, startDealBoxPayment } from "@/lib/actions/store";
import { finishRouteProgress, startRouteProgress } from "@/components/ui/route-progress";
import { toast } from "@/lib/stores";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

const perks = (label: string, allDay: boolean, memberDiscountPct: number, memberDealCount: number) => [
  { icon: Gift, title: allDay ? "Deal box open 24/7" : "Daily magic-hour deal", desc: allDay ? "A members-only fashion deal box, open any time of day, every day of the week." : `A fresh members-only fashion deal box opens every day, ${label}.` },
  { icon: Truck, title: "Free delivery", desc: "No delivery fee on any order, all year." },
  {
    icon: Zap,
    title: `${memberDiscountPct}% off on member deals`,
    desc: memberDealCount > 0
      ? `Instant ${memberDiscountPct}% off on ${memberDealCount} hand-picked product${memberDealCount === 1 ? "" : "s"} — applied automatically at checkout.`
      : `Hand-picked products at ${memberDiscountPct}% off — your member price is applied automatically at checkout.`,
    href: "/deal-box-deals" as const,
  },
] as const;

/** Days-left is read through useSyncExternalStore so Date.now() never runs during render.
 *  No real subscription needed — the value is only shown once (no live countdown). */
const noClockSubscribe = () => () => {};

/** Live status of the daily magic hours: "Live now · ends in …" or "Opens in …". Client-only so it never mismatches on hydration. */
function MagicClock({ cfg }: { cfg: DealBoxConfig }) {
  const [st, setSt] = useState<{ live: boolean; msLeft: number } | null>(null);
  useEffect(() => {
    const tick = () => setSt(magicState(cfg));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [cfg]);
  const MAGIC_LABEL = magicLabel(cfg);
  if (cfg.allDay) {
    return (
      <div className="flex min-w-0 items-center gap-3.5 rounded-none bg-black p-4 text-white md:p-5" role="status">
        <span className="grid size-11 shrink-0 place-items-center rounded-none bg-white/10"><Clock className="size-[22px]" strokeWidth={1.8} /></span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-white/60"><span className="size-2 rounded-full bg-emerald-400" /> Live now</p>
          <p className="mt-0.5 text-[13px] text-white/75">The Deal Box is open all day, every day</p>
        </div>
        <p className="shrink-0 text-3xl font-black leading-none tracking-tight md:text-4xl">24/7</p>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-none bg-black p-4 text-white sm:flex-row sm:items-center sm:gap-4 md:p-5" role="timer" aria-live="off">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-none bg-white/10"><Clock className="size-[22px]" strokeWidth={1.8} /></span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-white/60">
            {st?.live && <span className="size-2 rounded-full bg-emerald-400" />}
            {st?.live ? "Magic hours are on" : "Magic hours"} <span className="whitespace-nowrap">· {MAGIC_LABEL}</span>
          </p>
          <p className="mt-0.5 text-[13px] text-white/75">{st ? (st.live ? "Today’s deal box is open — ends in" : "Next deal box opens in") : "Every day, for a limited time"}</p>
        </div>
      </div>
      <p className="w-full rounded-none bg-white/10 py-2 text-center text-[32px] font-black tabular-nums leading-none tracking-tight sm:w-auto sm:shrink-0 sm:bg-transparent sm:py-0 sm:text-2xl md:text-3xl">{st ? clock(st.msLeft) : "--:--:--"}</p>
    </div>
  );
}

/** One plan card. "Best value" is auto-decided by lowest per-month cost (shown as a badge). */
function PlanCard({ plan, price, perMonth, best, busy, onPay }: { plan: DealPlan; price: number; perMonth: number; best: boolean; busy: boolean; onPay: () => void }) {
  return (
    <div className={cn("relative flex flex-col rounded-none border bg-white p-5 transition-colors", best ? "border-primary shadow-[0_6px_28px_-14px_rgba(224,36,122,0.45)]" : "border-black/10 hover:border-black/25")}>
      {best && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-none bg-primary px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-white">Best value</span>}
      <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-black/50">{PLAN_LABEL[plan]}</p>
      <p className="mt-2 flex items-baseline gap-1">
        <span className="text-4xl font-black tracking-tight tabular">₹{price}</span>
      </p>
      <p className="mt-0.5 text-[12px] font-medium text-black/55">~ ₹{perMonth} / month</p>
      <button type="button" onClick={onPay} disabled={busy}
        className={cn("mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-none text-[14px] font-bold transition-colors disabled:opacity-60",
          best ? "bg-primary text-white hover:bg-primary-hover" : "border border-black bg-white text-black hover:bg-black hover:text-white")}>
        {busy ? "Opening…" : <>Pay ₹{price} <ArrowRight className="size-4" /></>}
      </button>
    </div>
  );
}

/** Members-only pass: white section, three short perks, three pricing cards that go straight to Razorpay. */
export function ManaDealBox({ config, picks = [], activePass = null }: { config: DealBoxConfig; picks?: Product[]; activePass?: { plan: DealPlan; expiresAt: string } | null }) {
  const label = magicLabel(config);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<DealPlan | null>(null);
  const [done, setDone] = useState<{ plan: DealPlan; expiresAt: string } | null>(null);
  const [notAuth, setNotAuth] = useState(false);
  // daysLeft is read from the clock via useSyncExternalStore so Date.now() never runs during render;
  // one tick a day is enough so we don't subscribe to anything.
  const daysLeft = useSyncExternalStore(
    noClockSubscribe,
    () => activePass ? Math.max(0, Math.ceil((new Date(activePass.expiresAt).getTime() - Date.now()) / 86400e3)) : 0,
    () => 0,
  );

  if (!config.enabled) return null;

  // auto "best value" badge: the plan with the lowest per-month cost
  const perMonth = { monthly: config.plans.monthly, quarterly: Math.round(config.plans.quarterly / 3), yearly: Math.round(config.plans.yearly / 12) };
  const bestPlan: DealPlan = (Object.entries(perMonth) as [DealPlan, number][]).sort((a, b) => a[1] - b[1])[0][0];

  // Lazy-load Razorpay checkout.js once per page
  const loadCheckout = () => new Promise<boolean>((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.async = true;
    s.onload = () => resolve(true); s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

  const payForPlan = async (plan: DealPlan) => {
    setBusy(plan); setNotAuth(false);
    startRouteProgress();   // pink bar while we talk to Razorpay
    try {
      const start = await startDealBoxPayment(plan);
      if (!start.ok) {
        finishRouteProgress();
        if (/sign in/i.test(start.error)) { setNotAuth(true); setOpen(true); return; }
        toast.error(start.error); return;
      }
      const ready = await loadCheckout();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const Rzp = (window as any).Razorpay;
      if (!ready || !Rzp) { toast.error("Could not load the payment window. Check your connection."); return; }
      finishRouteProgress();   // modal is open now — hand control to Razorpay
      await new Promise<void>((resolve) => {
        const rzp = new Rzp({
          key: start.key, amount: start.amount, currency: "INR", order_id: start.rzpOrderId,
          name: "ManaBrand", description: `Mana Deal Box · ${PLAN_LABEL[start.plan]}`,
          prefill: { name: start.name, email: start.email, contact: start.phone }, theme: { color: "#e0247a" },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          handler: async (r: any) => {
            startRouteProgress();   // pink bar while the server verifies + grants the pass
            const confirm = await confirmDealBoxPayment({ plan: start.plan, rzpOrderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature });
            finishRouteProgress();
            if (confirm.ok) { setDone({ plan: confirm.plan, expiresAt: confirm.expiresAt }); setOpen(true); }
            else toast.error(confirm.error);
            resolve();
          },
          modal: { ondismiss: () => resolve() },
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        rzp.on("payment.failed", (r: any) => { toast.error(r.error?.description ?? "The payment failed. Please try again."); resolve(); });
        rzp.open();
      });
    } finally { setBusy(null); }
  };

  const untilStr = activePass ? new Date(activePass.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "";

  return (
    <section aria-labelledby="dealbox-heading" data-round className="bg-white text-black">
      <div className="container-page py-12 md:py-16">
        {/* Active-member banner — shows ABOVE the section header when the shopper already has a pass */}
        {activePass && (
          <div className="mb-6 flex flex-col items-start gap-3 rounded-none border border-primary/25 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 md:mb-8 md:p-5" role="status">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-none bg-primary text-white"><Crown className="size-[22px]" strokeWidth={1.9} /></span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-primary">You’re a Deal Box member</p>
                <p className="mt-0.5 text-[14px] text-black/75"><b className="text-black">{PLAN_LABEL[activePass.plan]}</b> pass · active until <b className="text-black">{untilStr}</b>{daysLeft > 0 && <span className="text-black/55"> · {daysLeft} day{daysLeft === 1 ? "" : "s"} left</span>}</p>
              </div>
            </div>
            <Link href="/account/deal-box" className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-primary bg-white px-4 text-[13px] font-bold text-primary hover:bg-primary hover:text-white">View pass <ArrowRight className="size-4" /></Link>
          </div>
        )}

        <SectionHeader id="dealbox-heading" eyebrow={config.allDay ? "Members only · 24/7" : "Members only · Daily"} title="Mana Deal Box" subtitle={config.allDay ? "Open 24/7 — members’ deals any time, every day." : `Opens every day in the magic hours, ${label}.`} />

        <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-5 md:mt-9 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-stretch lg:gap-8">
          <div className="grid min-w-0 gap-3">
            <MagicClock cfg={config} />
            <ul className="rise grid min-w-0 gap-3">
              {perks(label, config.allDay, config.memberDiscountPct, config.memberDealIds.length).map((k, i) => {
                const isLink = "href" in k;
                const inner = (
                  <>
                    <span className={cn("grid size-12 shrink-0 place-items-center rounded-none text-white", isLink ? "bg-primary" : "bg-black")}><k.icon className="size-[22px]" strokeWidth={1.8} /></span>
                    <div className="min-w-0 flex-1"><h3 className="text-[16px] font-extrabold tracking-tight">{k.title}</h3><p className="mt-0.5 text-[13px] leading-relaxed text-black/60">{k.desc}</p></div>
                    {isLink && <ArrowRight className="size-4 shrink-0 text-primary" />}
                  </>
                );
                const className = "flex items-center gap-4 rounded-none border border-black/10 bg-white p-4 transition-colors hover:border-primary md:p-5";
                return (
                  <li key={k.title} style={{ "--i": i } as React.CSSProperties}>
                    {isLink
                      ? <Link href={k.href} className={cn(className, "hover:bg-primary/5")}>{inner}</Link>
                      : <div className={className}>{inner}</div>}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* right column: plan cards for non-members, member summary for members */}
          {activePass ? (
            <div className="flex h-full flex-col rounded-none border border-primary/20 bg-gradient-to-br from-primary/5 to-neutral-50 p-5 md:p-6">
              <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-primary">Your pass</p>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-4xl font-black tracking-tight">{PLAN_LABEL[activePass.plan]}</span>
                <span className="text-sm font-medium text-black/55">active</span>
              </div>
              <p className="mt-1 text-[13px] text-black/60">Renews {untilStr}</p>
              <ul className="mt-5 grid gap-2 text-[13px] text-black/75">
                {[config.allDay ? "Deal box open 24/7" : `Daily deal box, ${label}`, "Free delivery on every order", `${config.memberDiscountPct}% off on member deals`].map((t) => (
                  <li key={t} className="flex items-center gap-2.5"><Check className="size-4 shrink-0 text-primary" strokeWidth={3} />{t}</li>
                ))}
              </ul>
              <Link href="/account/deal-box" className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-none bg-primary text-[14px] font-bold text-white hover:bg-primary-hover">Manage my pass <ArrowRight className="size-4" /></Link>
            </div>
          ) : (
            <div className="flex h-full flex-col rounded-none border border-black/10 bg-neutral-50 p-5 md:p-6">
              <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-black/50">Pick your pass</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {(["monthly", "quarterly", "yearly"] as DealPlan[]).map((p) => (
                  <PlanCard key={p} plan={p} price={config.plans[p]} perMonth={perMonth[p]} best={p === bestPlan} busy={busy === p} onPay={() => payForPlan(p)} />
                ))}
              </div>
              <ul className="mt-5 grid gap-2 text-[13px] text-black/75">
                {[config.allDay ? "Deal box open 24/7" : `Daily deal box, ${label}`, "Free delivery on every order", `${config.memberDiscountPct}% off on member deals`].map((t) => (
                  <li key={t} className="flex items-center gap-2.5"><Check className="size-4 shrink-0 text-primary" strokeWidth={3} />{t}</li>
                ))}
              </ul>
              <p className="mt-5 flex items-center justify-center gap-2 text-[11px] font-medium text-black/50"><Shield className="size-3.5" /> Secure payment by Razorpay <Lock className="size-3.5" /></p>
            </div>
          )}
        </div>
      </div>

      {picks.length > 0 && (
        <div className="container-page pb-12 md:pb-16"><h3 className="mb-4 text-lg font-black tracking-tight">Today’s picks for members</h3><ProductRail products={picks} /></div>
      )}

      {open && (
        <div role="dialog" aria-modal="true" aria-label={done ? "Mana Deal Box activated" : "Sign in to join the Deal Box"}
          className="fixed inset-0 z-[70] grid place-items-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => { setOpen(false); setNotAuth(false); }}>
          <div className="relative w-full max-w-sm rounded-none bg-white p-6 text-black" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => { setOpen(false); setNotAuth(false); }} aria-label="Close" className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-black/[0.06] hover:bg-black/10"><X className="size-4" /></button>
            {done ? (
              <div className="py-3 text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-full bg-primary/10 text-primary"><Check className="size-7" strokeWidth={3} /></span>
                <h3 className="mt-4 text-xl font-black tracking-tight">Welcome to the Deal Box</h3>
                <p className="mt-1.5 text-sm text-black/60">Your <b className="text-black">{PLAN_LABEL[done.plan]}</b> pass is active until <b className="text-black">{new Date(done.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</b>.</p>
                <Link href="/shop" onClick={() => setOpen(false)} className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-none bg-primary text-sm font-bold text-white">Shop with free delivery</Link>
              </div>
            ) : notAuth ? (
              <div className="py-3 text-center">
                <h3 className="pr-10 text-left text-xl font-black tracking-tight">Sign in to join</h3>
                <p className="mt-1.5 text-left text-sm text-black/60">Create an account or sign in, then come back and pick your pass. Payment is instant.</p>
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <Link href="/login?redirect=/" onClick={() => setOpen(false)} className="inline-flex h-11 items-center justify-center rounded-none border border-black text-[14px] font-bold">Sign in</Link>
                  <Link href="/register?redirect=/" onClick={() => setOpen(false)} className="inline-flex h-11 items-center justify-center rounded-none bg-primary text-[14px] font-bold text-white">Create account</Link>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
