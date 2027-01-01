import Link from "@/components/ui/link";
import { ArrowRight, ChevronRight, Crown, Gift, Package, Wallet } from "lucide-react";
import { AccountMenuList } from "@/components/store/account-nav";
import { OrderCard } from "@/components/store/order-card";
import { Avatar } from "@/components/ui/display";
import { getCurrentCustomer, getDealBox, getMyOrders, getWallet } from "@/lib/data";
import { getDealBoxPass, getMyReferral } from "@/lib/actions/store";
import { PLAN_LABEL } from "@/lib/magic-hours";
import { formatDate, formatINR } from "@/lib/utils";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const [me, orders, wallet, pass, deal, ref] = await Promise.all([getCurrentCustomer(), getMyOrders(), getWallet(), getDealBoxPass(), getDealBox(), getMyReferral()]);
  const active = orders.filter((o) => !["delivered", "cancelled", "returned"].includes(o.status));
  const cheapestPlan = Math.min(deal.plans.monthly, deal.plans.quarterly, deal.plans.yearly);
  return (
    <div className="space-y-6">
      <section className="flex items-center gap-4 rounded-[24px] bg-ink p-5 text-white md:p-7">
        <Avatar name={me.name} size={64} tone="#cc4a33" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-white/60">Welcome back</p>
          <h1 className="truncate font-display text-2xl font-semibold md:text-3xl">{me.name}</h1>
          <p className="truncate text-sm text-white/60">{me.email} · Member since {formatDate(me.joined, { month: "short", year: "numeric" })}</p>
        </div>
      </section>

      {/* Mana Deal Box membership — pinned at the top so members and non-members both see it */}
      {pass.active && pass.plan && pass.expiresAt ? (
        <Link href="/account/deal-box" className="flex items-center gap-4 rounded-[24px] border border-primary/25 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-4 transition-colors hover:border-primary/60 md:p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-white"><Crown className="size-[22px]" strokeWidth={1.9} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-primary">Deal Box member</p>
            <p className="mt-0.5 truncate text-[14px] font-semibold">{PLAN_LABEL[pass.plan]} pass · until {formatDate(pass.expiresAt, { day: "numeric", month: "short", year: "numeric" })}</p>
          </div>
          <ArrowRight className="size-4 shrink-0 text-primary" />
        </Link>
      ) : (
        <Link href="/#dealbox-heading" className="flex items-center gap-4 rounded-[24px] border border-line bg-card p-4 transition-colors hover:border-primary/60 md:p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-bg-subtle text-muted"><Crown className="size-[22px]" strokeWidth={1.8} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Join the Mana Deal Box</p>
            <p className="mt-0.5 truncate text-[14px] font-semibold">Free delivery + daily deals · from {formatINR(cheapestPlan)}</p>
          </div>
          <ArrowRight className="size-4 shrink-0 text-muted" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Link href="/account/orders" className="rounded-card border border-line bg-card p-3.5 text-center shadow-card transition-colors hover:border-line-strong md:p-5">
          <Package className="mx-auto size-5 text-accent" /><p className="mt-2 text-lg font-semibold tabular md:text-xl">{orders.length}</p><p className="text-xs text-muted">Orders</p>
        </Link>
        <Link href="/account/wallet" className="rounded-card border border-line bg-card p-3.5 text-center shadow-card transition-colors hover:border-line-strong md:p-5">
          <Wallet className="mx-auto size-5 text-accent" /><p className="mt-2 text-lg font-semibold tabular md:text-xl">{formatINR(wallet.balance)}</p><p className="text-xs text-muted">Wallet balance</p>
        </Link>
      </div>

      {/* Refer & earn — always visible so the user remembers it's there. Shows live earnings so it feels real, not promo. */}
      {ref.code && (
        <Link href="/account/refer"
          className="group flex items-center gap-4 overflow-hidden rounded-[24px] border border-primary/30 bg-gradient-to-r from-primary via-primary to-primary/80 p-4 text-white shadow-[0_6px_20px_-10px_rgb(224_36_122_/_0.6)] transition-transform hover:scale-[1.01] md:p-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 backdrop-blur-sm"><Gift className="size-6" strokeWidth={2} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-white/80">Refer &amp; earn</p>
            <p className="mt-0.5 truncate text-[15px] font-black">Invite a friend, get ₹50 the moment they sign up</p>
            {ref.converted > 0 && <p className="mt-0.5 text-[12px] font-medium text-white/85">You&rsquo;ve earned {formatINR(ref.earnedInr)} from {ref.converted} friend{ref.converted === 1 ? "" : "s"} so far ✨</p>}
          </div>
          <ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" />
        </Link>
      )}

      <AccountMenuList />

      {active.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-xl font-semibold">On the way</h2><Link href="/account/orders" className="inline-flex items-center text-sm font-medium">All orders <ChevronRight className="size-4" /></Link></div>
          <div className="space-y-3">{active.slice(0, 2).map((o) => <OrderCard key={o.id} order={o} />)}</div>
        </section>
      )}
    </div>
  );
}
