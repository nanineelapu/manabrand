import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchRzpPaymentMethod } from "@/lib/payments/razorpay";

/**
 * After a payment is captured, record HOW it was made (UPI, card, net banking or wallet) on the order, so the admin sees
 * what the customer really paid with instead of the option that was ticked before Razorpay's window opened.
 * Best effort: if Razorpay can't be asked, the order keeps its method and nothing else is affected.
 */
export async function recordPaidMethod(db: SupabaseClient, orderId: string, paymentId: string): Promise<void> {
  try {
    const method = await fetchRzpPaymentMethod(paymentId);
    if (!method) return;
    const { error } = await db.from("orders").update({ payment_method: method }).eq("id", orderId).neq("payment_method", "cod");
    if (error) console.error("[payment] could not record the payment method", orderId, error.message);
  } catch (e) {
    console.error("[payment] method lookup failed", orderId, e instanceof Error ? e.message : e);
  }
}
