import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { pageMeta } from "@/lib/seo";
import { ReferralLanding } from "./landing";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return pageMeta({ path: `/r/${code}`, title: "You’ve been invited to ManaBrand", description: "Install the app and claim your ₹500 welcome gift in the ManaBrand wallet." });
}

/** Referral landing: /r/CODE — shows the install app + create account screen. The mb_ref cookie
 *  (read by the register form) is set in proxy.ts, not here: cookie writes are only legal from
 *  middleware/Server Actions/Route Handlers, never from a page's Server Component render.
 *  If the code is wrong we silently drop it and show the generic sign-up. */
export default async function ReferralPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = (raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  if (!code) redirect("/register");

  let inviterName: string | null = null;
  try {
    const admin = createAdminClient();
    const { data } = await admin.from("profiles").select("full_name").eq("referral_code", code).maybeSingle();
    inviterName = (data as { full_name: string | null } | null)?.full_name ?? null;
  } catch { /* if lookup fails, we still treat the code as valid for sign-up */ }

  return <ReferralLanding code={code} inviterName={inviterName} />;
}
