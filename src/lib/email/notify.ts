import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";
import { ADMIN_ORDER_EMAILS, SUPPORT_EMAIL, sendEmail } from "./send";
import * as t from "./templates";

/**
 * "When X happens, email Y" — one function per event. All are fire-and-forget (call with `void`) and never throw.
 * They look up what they need with the service-role client, so callers only pass an id.
 */
const safe = async (fn: () => Promise<unknown>) => { try { await fn(); } catch (e) { console.error("[email] notify failed:", e instanceof Error ? e.message : e); } };

interface Buyer { email: string; full_name: string; notify_orders: boolean }
async function buyerOf(userId: string): Promise<Buyer | null> {
  const { data } = await createAdminClient().from("profiles").select("email, full_name, notify_orders").eq("id", userId).maybeSingle();
  return (data as Buyer | null) ?? null;
}

/**
 * Order confirmed → confirmation email with items, totals and address. (Transactional: sent even if marketing mail is off.)
 * Sent ONLY once the order is real: cash on delivery / wallet-paid orders right away, online orders once the money has arrived.
 * Safe to call from several places (checkout, Razorpay webhook): the first caller claims the send, the rest do nothing.
 */
export const notifyOrderPlaced = (orderId: string) => safe(async () => {
  const db = createAdminClient();
  const { data: o } = await db.from("orders")
    .select("number, total, subtotal, discount, shipping_fee, wallet_used, payment_method, payment_status, status, confirmation_emailed_at, address, user_id, order_items(name, qty, price, color, option_value)").eq("id", orderId).single();
  if (!o || o.confirmation_emailed_at || o.status === "cancelled") return;
  if (o.payment_method !== "cod" && o.payment_status !== "paid") return;   // online payment not received (yet) → no confirmation
  const { data: claimed } = await db.from("orders").update({ confirmation_emailed_at: new Date().toISOString() }).eq("id", orderId).is("confirmation_emailed_at", null).select("id");
  if (!claimed?.length) return;
  const b = await buyerOf(o.user_id); if (!b) return;
  const items = (o.order_items ?? []) as { name: string; qty: number; price: number; color: string | null; option_value: string }[];
  const mail = t.orderConfirmedEmail({
    name: b.full_name, number: o.number, total: o.total, paymentMethod: o.payment_method, siteUrl: siteUrl(), address: o.address,
    subtotal: o.subtotal, discount: o.discount, shipping: o.shipping_fee, wallet: o.wallet_used || undefined,
    items: items.map((i) => ({ name: i.name, qty: i.qty, price: i.price, size: i.option_value, color: i.color ?? undefined })),
  });
  // the shopper always gets their copy; admins get notified only when ADMIN_ORDER_EMAIL is set (comma-separated for multiple)
  const sent = await sendEmail({ to: b.email, ...mail });
  if (!sent.ok) await db.from("orders").update({ confirmation_emailed_at: null }).eq("id", orderId);   // let a later call try again
  const admins = ADMIN_ORDER_EMAILS();
  if (admins.length) await sendEmail({ to: admins, subject: `[Order] ${o.number} · ₹${o.total} · ${o.payment_method.toUpperCase()}`, html: mail.html, text: mail.text, replyTo: b.email });
});

/**
 * In-app "New order" alert for the admin and the sellers. Cash on delivery announces itself when it is placed; an online order
 * is announced here once its payment has succeeded. The database does it at most once per order and skips unpaid / cancelled ones.
 */
export const announceNewOrder = (orderId: string) => safe(async () => {
  const { error } = await createAdminClient().rpc("announce_new_order", { p_order: orderId });
  if (error) console.error("[order] new-order alert failed:", error.message);
});

/** The online payment was closed / declined / never finished → "payment not completed" (NOT "order cancelled"). Sent once. */
export const notifyPaymentNotCompleted = (orderId: string) => safe(async () => {
  const db = createAdminClient();
  const { data: o } = await db.from("orders").select("number, total, user_id, payment_method, payment_status, payment_email_at").eq("id", orderId).single();
  if (!o || o.payment_email_at || o.payment_method === "cod" || o.payment_status === "paid") return;
  const { data: claimed } = await db.from("orders").update({ payment_email_at: new Date().toISOString() }).eq("id", orderId).is("payment_email_at", null).select("id");
  if (!claimed?.length) return;
  const b = await buyerOf(o.user_id); if (!b) return;
  const sent = await sendEmail({ to: b.email, ...t.paymentNotCompletedEmail({ name: b.full_name, number: o.number, total: o.total, siteUrl: siteUrl() }) });
  if (!sent.ok) await db.from("orders").update({ payment_email_at: null }).eq("id", orderId);
});

/** Order moved to shipped / out for delivery / delivered / cancelled → tell the customer (respects "order updates" preference). Admins listed in ADMIN_ORDER_EMAIL also get a copy. */
export const notifyOrderStatus = (orderId: string, status: string) => safe(async () => {
  if (!t.EMAIL_STATUSES.includes(status)) return;
  const { data: o } = await createAdminClient().from("orders").select("number, user_id, awb, courier, confirmation_emailed_at").eq("id", orderId).single();
  if (!o) return;
  // never confirmed (an online payment that didn't complete) → there is no order to "cancel" as far as the shopper is concerned
  if (status === "cancelled" && !o.confirmation_emailed_at) return;
  const b = await buyerOf(o.user_id); if (!b) return;
  const m = t.orderStatusEmail({ name: b.full_name, number: o.number, status, awb: o.awb, courier: o.courier, siteUrl: siteUrl() });
  if (!m) return;
  if (b.notify_orders) await sendEmail({ to: b.email, ...m });
  const admins = ADMIN_ORDER_EMAILS();
  if (admins.length) await sendEmail({ to: admins, subject: `[Order ${status}] ${o.number}`, html: m.html, text: m.text });
});

/** Return request decided / progressed → tell the customer. */
export const notifyReturnStatus = (returnId: string, status: string) => safe(async () => {
  const { data: r } = await createAdminClient().from("returns").select("user_id, orders(number)").eq("id", returnId).single();
  if (!r) return;
  const b = await buyerOf(r.user_id); if (!b || !b.notify_orders) return;
  const number = (r.orders as unknown as { number: string } | null)?.number ?? "";
  const m = t.returnUpdateEmail({ name: b.full_name, number, status, siteUrl: siteUrl() });
  if (m) await sendEmail({ to: b.email, ...m });
});

/** Contact form → the ManaBrand inbox (Reply goes to the customer) + an auto-reply to the customer. */
export const notifyContact = (c: { name: string; email: string; phone?: string; order?: string; topic: string; message: string }) => safe(async () => {
  await Promise.all([
    sendEmail({ to: SUPPORT_EMAIL(), replyTo: c.email, ...t.contactInboxEmail({ ...c, siteUrl: siteUrl() }) }),
    sendEmail({ to: c.email, ...t.contactAckEmail({ name: c.name, topic: c.topic, message: c.message, siteUrl: siteUrl() }) }),
  ]);
});

/** First-time newsletter sign-up → welcome + WELCOME10 code. */
export const notifyNewsletter = (email: string) => safe(async () => { await sendEmail({ to: email, ...t.newsletterWelcomeEmail(siteUrl()) }); });

/** Seller applied → confirmation to the seller + a heads-up to the ManaBrand inbox. */
export const notifySellerApplied = (s: { store: string; owner: string; email: string; city: string }) => safe(async () => {
  await Promise.all([
    sendEmail({ to: s.email, ...t.sellerAppliedEmail({ store: s.store, owner: s.owner, siteUrl: siteUrl() }) }),
    sendEmail({ to: SUPPORT_EMAIL(), ...t.sellerAppliedAdminEmail({ store: s.store, owner: s.owner, city: s.city, siteUrl: siteUrl() }) }),
  ]);
});

/** Admin approved / suspended / rejected a store → tell the seller. */
export const notifySellerDecision = (s: { store: string; owner: string; email: string; status: "active" | "suspended" | "rejected" }) => safe(async () => {
  await sendEmail({ to: s.email, ...t.sellerDecisionEmail({ store: s.store, owner: s.owner, status: s.status, siteUrl: siteUrl() }) });
});

/** Stock was added to a product → email everyone waiting for it (each alert is used once, then deleted). */
export const notifyRestock = (productId: string) => safe(async () => {
  const db = createAdminClient();
  const { data: alerts } = await db.from("stock_alerts").select("id, email, option_value, color").eq("product_id", productId);
  if (!alerts?.length) return;
  const [{ data: opts }, { data: colors }, { data: p }] = await Promise.all([
    db.from("product_options").select("value, stock, color_id").eq("product_id", productId),
    db.from("product_colors").select("id, name").eq("product_id", productId),
    db.from("products").select("name, slug, status").eq("id", productId).maybeSingle(),
  ]);
  const product = p as { name: string; slug: string; status: string } | null;
  if (!product || product.status !== "active") return;
  const colorName = new Map(((colors ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]));
  const inStock = ((opts ?? []) as { value: string; stock: number; color_id: string }[]).filter((o) => o.stock > 0).map((o) => ({ size: o.value, color: colorName.get(o.color_id) ?? "" }));
  const sentIds: string[] = [];
  for (const a of alerts as { id: string; email: string; option_value: string; color: string }[]) {
    // '' means "any" for both the colour and the size the shopper was waiting for
    const ready = inStock.some((s) => (a.color === "" || s.color === a.color) && (a.option_value === "" || s.size === a.option_value));
    if (!ready) continue;
    const r = await sendEmail({ to: a.email, ...t.backInStockEmail({ name: product.name, size: a.option_value || undefined, color: a.color || undefined, slug: product.slug, siteUrl: siteUrl() }) });
    if (r.ok) sentIds.push(a.id);
  }
  if (sentIds.length) await db.from("stock_alerts").delete().in("id", sentIds);
});

/** One reminder for a left-behind cart. Returns true when an email was sent. (Used by the daily cron.) */
export async function notifyAbandonedCart(userId: string, productIds: string[]): Promise<boolean> {
  try {
    const db = createAdminClient();
    const { data: prof } = await db.from("profiles").select("email, full_name, notify_offers, status").eq("id", userId).maybeSingle();
    const b = prof as { email: string; full_name: string; notify_offers: boolean; status: string } | null;
    if (!b || !b.notify_offers || b.status !== "active") return false;
    const { data: prods } = await db.from("products").select("name, price, status").in("id", productIds);
    const items = ((prods ?? []) as { name: string; price: number; status: string }[]).filter((p) => p.status === "active");
    if (!items.length) return false;
    return (await sendEmail({ to: b.email, ...t.abandonedCartEmail({ name: b.full_name, items, siteUrl: siteUrl() }) })).ok;
  } catch (e) { console.error("[email] abandoned cart failed:", e instanceof Error ? e.message : e); return false; }
}
