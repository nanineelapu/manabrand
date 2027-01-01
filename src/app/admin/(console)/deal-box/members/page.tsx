import Link from "@/components/ui/link";
import { ArrowLeft, Clock, Crown, Users, Wallet } from "lucide-react";
import { PageHeader, Panel } from "@/components/shared/blocks";
import { adminGetDealBoxPasses } from "@/lib/actions/store";
import { PLAN_LABEL } from "@/lib/magic-hours";
import { cn, formatDate, formatINR } from "@/lib/utils";

export const metadata = { title: "Deal Box members" };

/** Admin → Deal Box → Members: every pass ever bought + a summary of who's active right now. */
export default async function AdminDealBoxMembersPage() {
  const { passes, summary } = await adminGetDealBoxPasses();
  const active = passes.filter((p) => p.active);
  const expired = passes.filter((p) => !p.active);

  return (
    <>
      <div className="mb-3 flex items-center gap-2 text-[13px]"><Link href="/admin/deal-box" className="inline-flex items-center gap-1 text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Back to Deal Box</Link></div>
      <PageHeader title="Deal Box members" subtitle="Everyone who has ever bought a Mana Deal Box pass, with who's still active, which plan and when it expires." />

      {/* summary */}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Active members" value={summary.activeMembers} icon={<Crown className="size-4" />} sub="passes not expired" />
        <Stat label="Total passes sold" value={summary.totalPasses} icon={<Users className="size-4" />} />
        <Stat label="Total revenue" value={formatINR(summary.totalRevenueInr)} icon={<Wallet className="size-4" />} sub="all-time, pre-fees" />
        <Stat label="Plan split" value={`${summary.byPlan.monthly}·${summary.byPlan.quarterly}·${summary.byPlan.yearly}`} sub="1mo · 3mo · 1yr" />
      </div>

      {/* active list */}
      <Panel title={`Active members (${active.length})`}>
        <p className="mb-3 text-[13px] text-muted">Shoppers whose pass has not expired yet. Click a row to open their customer page.</p>
        {active.length === 0 ? (
          <p className="rounded-ctl bg-bg-subtle p-6 text-center text-sm text-muted">No active passes right now. They&rsquo;ll appear here the moment someone subscribes.</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-ctl border border-line">
            {active.map((r) => <PassRow key={r.id} row={r} />)}
          </ul>
        )}
      </Panel>

      {/* expired history */}
      {expired.length > 0 && (
        <div className="mt-6">
          <Panel title={`Expired / previous passes (${expired.length})`}>
            <p className="mb-3 text-[13px] text-muted">Historical passes — the pass has lapsed. The customer can re-subscribe from the home page.</p>
            <ul className="divide-y divide-line overflow-hidden rounded-ctl border border-line">
              {expired.slice(0, 100).map((r) => <PassRow key={r.id} row={r} expired />)}
            </ul>
            {expired.length > 100 && <p className="mt-3 text-[12px] text-muted">Showing the 100 most recent expired passes.</p>}
          </Panel>
        </div>
      )}
    </>
  );
}

function PassRow({ row: r, expired = false }: { row: Awaited<ReturnType<typeof adminGetDealBoxPasses>>["passes"][number]; expired?: boolean }) {
  return (
    <li className="grid gap-2 px-4 py-3.5 md:grid-cols-[1.4fr_0.9fr_0.9fr_auto_auto] md:items-center">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Member</p>
        <Link href={`/admin/customers/${r.user.id}`} className="block truncate text-[14px] font-semibold hover:text-primary">{r.user.name}</Link>
        <p className="truncate text-[12px] text-muted">{r.user.email}{r.user.phone ? ` · ${r.user.phone}` : ""}</p>
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Plan</p>
        <p className="text-[14px] font-semibold">{PLAN_LABEL[r.plan]}</p>
        <p className="text-[12px] text-muted">Paid {formatINR(r.amount)}</p>
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Started</p>
        <p className="text-[14px] font-semibold tabular">{formatDate(r.startedAt, { day: "numeric", month: "short", year: "numeric" })}</p>
      </div>
      <div className="md:text-right">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{expired ? "Expired on" : "Active until"}</p>
        <p className="text-[14px] font-semibold tabular">{formatDate(r.expiresAt, { day: "numeric", month: "short", year: "numeric" })}</p>
      </div>
      <div className="md:text-right">
        {expired ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-bg-subtle px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-muted"><Clock className="size-3" /> Expired</span>
        ) : (
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider", r.daysLeft <= 7 ? "bg-warning-bg text-warning" : "bg-success-bg text-success")}>
            <Crown className="size-3" /> {r.daysLeft} day{r.daysLeft === 1 ? "" : "s"} left
          </span>
        )}
      </div>
    </li>
  );
}

function Stat({ label, value, sub, icon }: { label: string; value: string | number; sub?: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-card border border-line bg-card p-4 shadow-card">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{icon}{label}</p>
      <p className="mt-1.5 text-xl font-bold tabular">{value}</p>
      {sub && <p className="text-[11px] text-muted">{sub}</p>}
    </div>
  );
}
