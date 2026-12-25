import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notifyPaymentNotCompleted } from "@/lib/email/notify";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * An online payment that never completed (window closed, card declined, tab killed): take the order back out of the books.
 * Timeline reads  Order placed → Payment not completed → Cancelled. Stock, wallet and coupon go back, the payment is marked
 * "failed", and the shopper gets ONE "payment not completed" email — never an "order cancelled" one (they were never confirmed).
 * `cancelWith` is the client that is allowed to cancel this order: the shopper's own session, or the admin client from the cron.
 */
export async function abandonUnpaidOrder(orderId: string, reason: string, cancelWith: SupabaseClient): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const db = createAdminClient();
  const { data } = await db.from("orders").select("id, status, payment_method, payment_status").eq("id", orderId).maybeSingle();
  const o = data as { id: string; status: string; payment_method: string; payment_status: string } | null;
  if (!o) return { ok: false, error: "Order not found." };
  // COD orders, paid orders (the payment arrived while the window was closing) and already-closed orders are left alone
  if (o.payment_method === "cod" || o.payment_status === "paid" || o.status === "cancelled") return { ok: true, skipped: true };

  await db.from("order_events").insert({ order_id: orderId, status: o.status, note: "Payment not completed" });
  const { error } = await cancelWith.rpc("cancel_order", { p_order: orderId, p_reason: reason });
  if (error) return { ok: false, error: error.message };
  const wr = await db.rpc("wallet_refund_order", { p_order: orderId });
  if (wr.error) console.error("[abandon] wallet restore failed", orderId, wr.error.message);
  await db.from("orders").update({ payment_status: "failed" }).eq("id", orderId).eq("payment_status", "pending");
  await notifyPaymentNotCompleted(orderId);
  return { ok: true };
}
