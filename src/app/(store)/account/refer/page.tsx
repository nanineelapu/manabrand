import { AccountPageHeader } from "@/components/store/account-nav";
import { getMyReferral } from "@/lib/actions/store";
import { ReferralShare } from "./share";

export const metadata = { title: "Refer a friend" };

export default async function AccountReferPage() {
  const r = await getMyReferral();
  return (
    <div className="space-y-6">
      <AccountPageHeader title="Refer a friend" subtitle="Share your link — you get ₹50 in your wallet the moment your friend signs up. They get the usual ₹500 welcome gift." />
      {r.code ? <ReferralShare summary={r} /> : (
        <section className="rounded-[24px] border border-line bg-card p-5 text-sm text-muted">
          Finish creating your account to get your referral link.
        </section>
      )}
    </div>
  );
}
