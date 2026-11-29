import Link from "next/link";
import { ArrowRight, Check, Crown, Gift, Truck, Zap } from "lucide-react";
import { AccountPageHeader } from "@/components/store/account-nav";
import { getMyDealBoxPasses } from "@/lib/actions/store";
import { PLAN_LABEL } from "@/lib/magic-hours";
import { formatDate, formatINR } from "@/lib/utils";

export const metadata = { title: "My Deal Box pass" };

/** Account → Deal Box: the shopper's current membership + a short history. Signed-in only (handled by /account layout). */
export default async function AccountDealBoxPage() {
  const passes = await getMyDealBoxPasses();
  const active = passes.find((p) => p.active) ?? null;
  const history = passes.filter((p) => p !== active);

  return (
    <div className="space-y-6">
      <AccountPageHeader title="Mana Deal Box" subtitle={active ? "Your membership is active." : "You don’t have an active pass yet."} />

      {active ? (
        <section className="overflow-hidden rounded-[24px] border border-primary/25 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5 md:p-7">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-primary text-white"><Crown className="size-[22px]" strokeWidth={1.9} /></span>
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-primary">Active member</p>
              <p className="mt-0.5 text-lg font-black tracking-tight">{PLAN_LABEL[active.plan]} pass</p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-ctl border border-primary/15 bg-white p-4"><p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Started</p><p className="mt-1 text-[15px] font-bold">{formatDate(active.startedAt, { day: "numeric", month: "short", year: "numeric" })}</p></div>
            <div className="rounded-ctl border border-primary/15 bg-white p-4"><p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Active until</p><p className="mt-1 text-[15px] font-bold">{formatDate(active.expiresAt, { day: "numeric", month: "short", year: "numeric" })}</p></div>
            <div className="rounded-ctl border border-primary/15 bg-white p-4"><p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Paid</p><p className="mt-1 text-[15px] font-bold tabular">{formatINR(active.amount)}</p></div>
          </div>
          <ul className="mt-5 grid gap-2 text-[13px] text-black/75">
            {[{ icon: Gift, text: "Members-only Deal Box, open 24/7" }, { icon: Truck, text: "Free delivery on every order" }, { icon: Zap, text: "Early access to new styles and festive drops" }].map(({ icon: I, text }) => (
              <li key={text} className="flex items-center gap-2.5"><I className="size-4 text-primary" /> {text}</li>
            ))}
          </ul>
          <Link href="/shop" className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-[14px] font-bold text-white hover:bg-primary-hover">Shop with free delivery <ArrowRight className="size-4" /></Link>
        </section>
      ) : (
        <section className="rounded-[24px] border border-line bg-card p-5 md:p-7">
          <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-bg-subtle text-muted"><Crown className="size-[22px]" strokeWidth={1.8} /></span><div><p className="text-lg font-black tracking-tight">No active pass</p><p className="mt-0.5 text-sm text-muted">Join the Mana Deal Box from the home page to unlock free delivery and daily members-only deals.</p></div></div>
          <ul className="mt-5 grid gap-2 text-[13px] text-fg/75">
            {["1 month — ₹49", "3 months — ₹99 (best value)", "1 year — ₹399"].map((t) => (
              <li key={t} className="flex items-center gap-2.5"><Check className="size-4 text-primary" strokeWidth={3} /> {t}</li>
            ))}
          </ul>
          <Link href="/#dealbox-heading" className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-[14px] font-bold text-white hover:bg-primary-hover">Pick your pass <ArrowRight className="size-4" /></Link>
        </section>
      )}

      {history.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-xl font-semibold">Pass history</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-card">
            {history.map((p) => (
              <li key={p.id} className="flex items-center gap-4 px-4 py-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-bg-subtle"><Crown className="size-5 text-muted" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold">{PLAN_LABEL[p.plan]} pass</p>
                  <p className="text-[12px] text-muted">{formatDate(p.startedAt, { day: "numeric", month: "short", year: "numeric" })} — {formatDate(p.expiresAt, { day: "numeric", month: "short", year: "numeric" })}</p>
                </div>
                <p className="shrink-0 text-[14px] font-bold tabular">{formatINR(p.amount)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
