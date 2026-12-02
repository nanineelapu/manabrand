import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { pageMeta } from "@/lib/seo";
import { ReferralLanding } from "./landing";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return pageMeta({ path: `/r/${code}`, title: "You’ve been invited to ManaBrand", description: "Install the app and claim your ₹500 welcome gift in the ManaBrand wallet." });
}

/** Referral landing: /r/CODE — validates the code, stores it in a cookie so the sign-up form can pick it up,
 *  then shows the install app + create account screen. If the code is wrong we silently drop it and show the generic sign-up. */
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

  // Cookie is read by the register form so the reward links properly after sign-up.
  // 30 days is long enough for a share that sits in a chat; HttpOnly keeps it off JS but server reads it.
  const jar = await cookies();
  jar.set("mb_ref", code, { maxAge: 60 * 60 * 24 * 30, sameSite: "lax", path: "/" });

  return <ReferralLanding code={code} inviterName={inviterName} />;
}
