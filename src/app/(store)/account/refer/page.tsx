import { AccountPageHeader } from "@/components/store/account-nav";
import { getMyReferral } from "@/lib/actions/store";
import { ReferralShare } from "./share";

export const metadata = { title: "Refer a friend" };

export default async function AccountReferPage() {
  const r = await getMyReferral();
  return (
    <div className="space-y-6">
      <AccountPageHeader title="Refer a friend" subtitle="Share your link — your friend gets ₹100, you get ₹100 when they place their first order." />
      {r.code ? <ReferralShare summary={r} /> : (
        <section className="rounded-[24px] border border-line bg-card p-5 text-sm text-muted">
          Finish creating your account to get your referral link.
        </section>
      )}
    </div>
  );
}
