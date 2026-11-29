import Link from "next/link";
import { Gift, Users } from "lucide-react";
import { PageHeader, Panel } from "@/components/shared/blocks";
import { adminGetReferrals } from "@/lib/actions/store";
import { formatDate, formatINR } from "@/lib/utils";

export const metadata = { title: "Referrals" };

export default async function AdminReferralsPage() {
  const { awarded, inviters, totalRewardInr } = await adminGetReferrals();

  return (
    <>
      <PageHeader title="Referrals" subtitle="Who invited whom, which invites converted, and how much ManaBrand has paid out." />

      {/* top stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Total inviters" value={inviters.length} icon={<Users className="size-4" />} />
        <Stat label="Successful referrals" value={awarded.length} icon={<Gift className="size-4" />} />
        <Stat label="Total payout" value={formatINR(totalRewardInr)} sub="both sides combined" />
        <Stat label="Per side" value={formatINR(awarded.length ? Math.round(totalRewardInr / (awarded.length * 2)) : 0)} sub="current reward" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        {/* Awarded referrals */}
        <Panel title={`Awarded referrals (${awarded.length})`}>
          <p className="mb-3 text-[13px] text-muted">Each row: the inviter, the new shopper and the first paid order that triggered the reward.</p>
          {awarded.length === 0 ? (
            <p className="rounded-ctl bg-bg-subtle p-6 text-center text-sm text-muted">No referrals have converted yet. Rows appear once a referred shopper places their first paid order.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-ctl border border-line">
              {awarded.map((r) => (
                <li key={r.id} className="grid gap-2 px-4 py-3.5 md:grid-cols-[1.2fr_1.2fr_auto_auto] md:items-center">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Referrer</p>
                    <Link href={`/admin/customers/${r.referrer.id}`} className="block truncate text-[14px] font-semibold hover:text-primary">{r.referrer.name}</Link>
                    <p className="truncate text-[12px] text-muted">{r.referrer.email}{r.referrer.code ? ` · ${r.referrer.code}` : ""}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">New shopper</p>
                    <Link href={`/admin/customers/${r.referred.id}`} className="block truncate text-[14px] font-semibold hover:text-primary">{r.referred.name}</Link>
                    <p className="truncate text-[12px] text-muted">{r.referred.email}</p>
                  </div>
                  <div className="min-w-0 md:text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">First order</p>
                    {r.firstOrderId && r.firstOrderNumber ? (
                      <Link href={`/admin/orders/${r.firstOrderId}`} className="text-[13px] font-semibold tabular hover:text-primary">{r.firstOrderNumber}</Link>
                    ) : <p className="text-[13px] text-muted">—</p>}
                    <p className="text-[12px] text-muted">{formatDate(r.createdAt, { day: "numeric", month: "short" })}</p>
                  </div>
                  <div className="md:text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Paid out</p>
                    <p className="text-[14px] font-bold tabular">{formatINR(r.reward * 2)}</p>
                    <p className="text-[11px] text-muted">{formatINR(r.reward)} × 2</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Top inviters */}
        <Panel title={`Inviters (${inviters.length})`}>
          <p className="mb-3 text-[13px] text-muted">Every customer who has brought in at least one signup — sorted by reach.</p>
          {inviters.length === 0 ? (
            <p className="rounded-ctl bg-bg-subtle p-6 text-center text-sm text-muted">No one has used a referral link yet.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-ctl border border-line">
              {inviters.map((i, idx) => (
                <li key={i.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-bg-subtle text-[12px] font-bold tabular text-muted">{idx + 1}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/customers/${i.id}`} className="block truncate text-[14px] font-semibold hover:text-primary">{i.name}</Link>
                    <p className="truncate text-[12px] text-muted">{i.email} · <span className="font-mono tracking-wider">{i.code}</span></p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[13px] font-bold tabular">{i.invited} <span className="text-[11px] font-medium text-muted">sent</span></p>
                    <p className="text-[12px] text-muted">{i.converted} shopped · {formatINR(i.earnedInr)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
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
