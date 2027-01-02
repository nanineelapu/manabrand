import { NextResponse } from "next/server";
import { getSessionProfile } from "@/lib/auth/session";
import { PREVIEW_COOKIE } from "@/lib/maintenance";

/**
 * Admin only: lets the admin look at the real shop while maintenance mode is on (sets a 2-hour cookie and opens the shop).
 * /api/preview?off=1 ends the preview. Anyone who is not a signed-in admin is sent to the admin login.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const me = await getSessionProfile();
  if (!me || me.role !== "admin") return NextResponse.redirect(new URL(`/admin/login?next=${encodeURIComponent("/admin/settings")}`, url));
  const off = !!url.searchParams.get("off");
  const res = NextResponse.redirect(new URL(off ? "/admin/settings" : "/", url));
  // readable by the page's own script on purpose (it only decides whether to show the maintenance message); not a secret
  res.cookies.set(PREVIEW_COOKIE, "1", { path: "/", maxAge: off ? 0 : 60 * 60 * 2, sameSite: "lax", httpOnly: false });
  return res;
}
