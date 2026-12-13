import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Safety net for the checkout -> Razorpay flow.
 *
 * When a shopper clicks "Pay" we create the order in the database first, then open Razorpay. The
 * client-side code cancels the order automatically if the shopper closes the payment modal, but the
 * tab can also be closed before that server call fires. This cron sweeps up any order that is
 * still status='placed' AND payment_status='pending' AND was created more than 15 minutes ago, and
 * cancels it the same way cancel_order() does — which restores stock, wallet spend and coupon use
 * cleanly. Razorpay's own webhook (payment.captured) will beat this to the punch if the shopper did
 * actually pay, so a legitimately-paid order can never be cancelled here.
 *
 * Runs once a day (see vercel.json; Vercel Hobby plan is limited to daily crons). The client-side
 * cancelOrder() call on payment dismissal handles the common case instantly; this cron only mops
 * up orphans where the browser was killed before that call could run. Vercel invokes it with
 * `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || req.headers.get("authorization")?.trim() !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = createAdminClient();
  // 30 minutes: gives Razorpay's own webhook (typically arrives within seconds) a huge margin
  // before we pre-emptively cancel. Longer than this and stock sits reserved for a ghost order.
  const cutoff = new Date(Date.now() - 30 * 60e3).toISOString();

  // Only non-COD orders that never finished paying can go stale. COD orders are legitimately
  // "pending" until delivery, so they are excluded.
  const { data, error } = await db
    .from("orders")
    .select("id, number, created_at, payment_method, payment_status, status, total")
    .eq("status", "placed")
    .eq("payment_status", "pending")
    .neq("payment_method", "cod")
    .gt("total", 0)
    .lt("created_at", cutoff)
    .limit(200);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  const rows = (data ?? []) as { id: string; number: string }[];
  let cancelled = 0, skipped = 0;
  for (const o of rows) {
    const { error: ce } = await db.rpc("cancel_order", { p_order: o.id, p_reason: "Payment not completed" });
    if (ce) { console.error("[cron] cancel failed", o.number, ce.message); skipped++; continue; }
    // Wallet / coupon rollback — cancel_order already restores stock via order_items.
    const { error: we } = await db.rpc("wallet_refund_order", { p_order: o.id });
    if (we) console.error("[cron] wallet restore failed", o.number, we.message);
    cancelled++;
  }

  return Response.json({ ok: true, cancelled, skipped, checked: rows.length });
}
