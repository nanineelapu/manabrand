"use server";

import { revalidatePath } from "next/cache";
import { notifyContact, notifyNewsletter, notifyOrderPlaced, notifyOrderStatus } from "@/lib/email/notify";
import { createRzpOrder, onlinePaymentsLive, verifyCheckoutSignature } from "@/lib/payments/razorpay";
import { refundOrderIfPaid } from "@/lib/payments/refund";
import { supabaseUrl } from "@/lib/supabase/env";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { emailError, nameError, normalizeEmail, normalizePhone } from "@/lib/auth/validation";
import { AREA, OUT_OF_AREA, inServiceArea } from "@/lib/locale";
import { clampStr, demoResult, fail, guarded, isUuid, live, type Result } from "./common";

/* ================================================================= orders */
export interface CartLineInput { productId: string; color: string; size: string; qty: number }
export interface AddressInput { name: string; phone: string; line1: string; line2?: string; city: string; state: string; pincode: string }

/**
 * Places the order inside ONE database transaction (place_order): prices, stock, coupon and shipping are all
 * decided by the database. The browser only says WHAT it wants, never how much it costs.
 */
export async function placeOrder(input: {
  lines: CartLineInput[]; address: AddressInput; method: "upi" | "card" | "cod" | "netbanking"; coupon?: string | null; express?: boolean; wallet?: number;
}): Promise<Result<{ orderId: string; number: string; total: number; paymentStatus: "paid" | "pending" }>> {
  return guarded(["customer"], async () => {
    const supabase = await createClient();
    const items = input.lines.map((l) => ({ product_id: l.productId, color: l.color, option_value: l.size, qty: l.qty }));
    if (!items.every((i) => isUuid(i.product_id))) return { ok: false, error: "Your bag contains items that are no longer available. Please remove them and try again." };
    const phone = normalizePhone(input.address.phone);
    if (!phone) return { ok: false, error: "Enter a valid delivery phone number." };
    if (!inServiceArea(String(input.address.pincode ?? ""))) return { ok: false, error: OUT_OF_AREA };
    const walletAsk = Math.max(0, Math.floor(Number(input.wallet) || 0));   // how much of the wallet to spend (the database caps it at the balance and the order total)
    const args = { p_items: items, p_address: { ...input.address, phone }, p_payment_method: input.method, p_coupon: input.coupon ?? null, p_express: Boolean(input.express) };

    // One database transaction: the order AND the wallet spend (place_order_wallet caps it by balance, tier and total).
    const { data, error } = walletAsk > 0
      ? await supabase.rpc("place_order_wallet", { ...args, p_wallet: walletAsk })
      : await supabase.rpc("place_order", args);
    if (error) {
      if (/place_order_wallet/i.test(error.message) || error.code === "PGRST202") {
        return { ok: false, error: "Wallet payments aren’t switched on yet. Please turn off “Use wallet balance” and try again." };
      }
      throw new Error(error.message);
    }
    const row = (Array.isArray(data) ? data[0] : data) as { order_id: string; order_number: string; total: number };

    // Mana Deal Box: active members get the admin-picked products at the configured % off.
    // Runs AFTER place_order so wallet/coupon/shipping stay as they were — only the item prices and totals move.
    try {
      const admin = createAdminClient();
      const mdc = await admin.rpc("apply_dealbox_member_discount", { p_order: row.order_id });
      if (!mdc.error) {
        // read the fresh total; if the discount changed anything, the order total is now lower
        const { data: fresh } = await admin.from("orders").select("total").eq("id", row.order_id).maybeSingle();
        if (fresh && typeof (fresh as { total: number }).total === "number") row.total = (fresh as { total: number }).total;
      }
    } catch { /* if the function doesn't exist yet (migration not run), fall through — order still works */ }

    if (row.total > 0 && input.method !== "cod" && !onlinePaymentsLive()) return { ok: false, error: "Online payment isn’t available yet — please choose Cash on delivery." };

    // PAYMENTS: cash on delivery is "pending" until delivery. If the order was 100% covered by wallet,
    // total is 0 and it's already marked paid in the database.
    const paymentStatus: "paid" | "pending" = row.total === 0 ? "paid" : "pending";
    void notifyOrderPlaced(row.order_id); // confirmation email (never blocks or fails the order)
    revalidatePath("/account/orders");
    return { ok: true, orderId: row.order_id, number: row.order_number, total: row.total, paymentStatus };
  });
}

export async function cancelOrder(orderId: string, reason: string): Promise<Result> {
  return guarded(["customer", "admin"], async () => {
    if (!isUuid(orderId)) return { ok: false, error: "Order not found." };
    const { error } = await (await createClient()).rpc("cancel_order", { p_order: orderId, p_reason: clampStr(reason, 200) });
    if (error) throw new Error(error.message);
    // The order was never delivered, so what the customer paid is put back: wallet money to the wallet (once, by the
    // database), an online payment to the original method. Neither step can block or undo the cancellation itself.
    const wr = await createAdminClient().rpc("wallet_refund_order", { p_order: orderId });
    if (wr.error) console.error("[cancel] wallet restore failed", orderId, wr.error.message);
    const rf = await refundOrderIfPaid(orderId).catch((e: unknown) => ({ ok: false, refunded: false, error: String(e) }));
    if (!rf.ok) console.error("[cancel] payment reversal failed", orderId, rf.error);
    void notifyOrderStatus(orderId, "cancelled");
    revalidatePath("/account/orders"); revalidatePath("/admin/orders");
    return { ok: true };
  });
}

export async function requestReturn(input: { orderId: string; itemId: string; reason: string; note?: string }): Promise<Result> {   // exchanges only — ManaBrand does not refund delivered items
  return guarded(["customer"], async () => {
    if (!isUuid(input.orderId) || !isUuid(input.itemId)) return { ok: false, error: "Item not found." };
    if (!clampStr(input.note, 500)) return { ok: false, error: "Tell us the size or colour you would like instead." };
    const { error } = await (await createClient()).rpc("request_return", {
      p_order: input.orderId, p_item: input.itemId, p_type: "exchange", p_reason: clampStr(input.reason, 120), p_note: clampStr(input.note, 500) || null,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/account/returns"); revalidatePath(`/account/orders/${input.orderId}`);
    return { ok: true };
  });
}

/* ================================================================ addresses */
export async function saveAddress(input: AddressInput & { id?: string; label: "Home" | "Work" | "Other"; isDefault: boolean }): Promise<Result<{ id: string }>> {
  return guarded(["customer"], async (actor) => {
    const phone = normalizePhone(input.phone);
    if (!phone) return { ok: false, error: "Enter a valid 10-digit mobile number." };
    if (!inServiceArea(input.pincode)) return { ok: false, error: OUT_OF_AREA };
    const row = { user_id: actor.id, label: input.label, name: clampStr(input.name, 80), phone, line1: clampStr(input.line1, 160), line2: clampStr(input.line2, 160) || null,
      city: clampStr(input.city, 60), state: AREA.state, pincode: input.pincode, is_default: input.isDefault };
    if (!row.name || !row.line1 || !row.city) return { ok: false, error: "Please complete the address." };
    const supabase = await createClient();

    // Deduplication check: if adding new address, prevent duplicate entries from rapid double-clicks
    if (!input.id || !isUuid(input.id)) {
      const { data: existing } = await supabase
        .from("addresses")
        .select("id")
        .eq("user_id", actor.id)
        .eq("line1", row.line1)
        .eq("pincode", row.pincode)
        .eq("phone", phone)
        .maybeSingle();

      if (existing) {
        if (input.isDefault) {
          await supabase.from("addresses").update({ is_default: false }).eq("user_id", actor.id);
          await supabase.from("addresses").update({ is_default: true }).eq("id", existing.id);
        }
        revalidatePath("/account/addresses");
        return { ok: true, id: existing.id };
      }
    }

    if (input.isDefault) await supabase.from("addresses").update({ is_default: false }).eq("user_id", actor.id);   // the unique index allows one default
    const q = input.id && isUuid(input.id) ? supabase.from("addresses").update(row).eq("id", input.id).eq("user_id", actor.id).select("id").single()
                                           : supabase.from("addresses").insert(row).select("id").single();
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    revalidatePath("/account/addresses");
    return { ok: true, id: (data as { id: string }).id };
  });
}
export async function deleteAddress(id: string): Promise<Result> {
  return guarded(["customer"], async (actor) => {
    const { error } = await (await createClient()).from("addresses").delete().eq("id", id).eq("user_id", actor.id);
    if (error) throw new Error(error.message);
    revalidatePath("/account/addresses");
    return { ok: true };
  });
}

/* ================================================================= profile */
export async function updateProfile(input: { name: string; dob?: string; notifyOrders: boolean; notifyOffers: boolean; notifyWhatsapp: boolean }): Promise<Result> {
  return guarded(["customer", "seller", "admin"], async (actor) => {
    const nErr = nameError(input.name); if (nErr) return { ok: false, error: nErr };
    const { error } = await (await createClient()).from("profiles").update({
      full_name: input.name.trim(), dob: input.dob || null, notify_orders: input.notifyOrders, notify_offers: input.notifyOffers, notify_whatsapp: input.notifyWhatsapp,
    }).eq("id", actor.id);
    if (error) throw new Error(error.message);
    revalidatePath("/account", "layout");
    return { ok: true };
  });
}

/* ========================================================= cart & wishlist */
export async function loadShopperState(): Promise<Result<{ wishlist: string[]; cart: { productId: string; color: string; size: string; qty: number }[]; coupon: string | null }>> {
  return guarded(["customer"], async (actor) => {
    const supabase = await createClient();
    const [w, c] = await Promise.all([
      supabase.from("wishlists").select("product_id").eq("user_id", actor.id).order("created_at", { ascending: false }),
      supabase.from("carts").select("coupon, cart_items(product_id, color, option_value, qty)").eq("user_id", actor.id).maybeSingle(),
    ]);
    const cart = ((c.data as { coupon: string | null; cart_items: { product_id: string; color: string | null; option_value: string; qty: number }[] } | null)?.cart_items ?? [])
      .map((i) => ({ productId: i.product_id, color: i.color ?? "", size: i.option_value, qty: i.qty }));
    return { ok: true, wishlist: (w.data ?? []).map((x: { product_id: string }) => x.product_id), cart, coupon: (c.data as { coupon: string | null } | null)?.coupon ?? null };
  });
}
export async function saveWishlist(productIds: string[]): Promise<Result> {
  return guarded(["customer"], async (actor) => {
    const ids = [...new Set(productIds.filter(isUuid))].slice(0, 200);
    const supabase = await createClient();
    await supabase.from("wishlists").delete().eq("user_id", actor.id);
    if (ids.length) { const { error } = await supabase.from("wishlists").insert(ids.map((p) => ({ user_id: actor.id, product_id: p }))); if (error) throw new Error(error.message); }
    return { ok: true };
  });
}
export async function saveCart(lines: CartLineInput[], coupon: string | null): Promise<Result> {
  return guarded(["customer"], async (actor) => {
    const supabase = await createClient();
    const { data: cart, error } = await supabase.from("carts").upsert({ user_id: actor.id, coupon, updated_at: new Date().toISOString(), reminded_at: null }, { onConflict: "user_id" }).select("id").single();
    if (error) throw new Error(error.message);
    const id = (cart as { id: string }).id;
    await supabase.from("cart_items").delete().eq("cart_id", id);
    const rows = lines.filter((l) => isUuid(l.productId)).slice(0, 40).map((l) => ({ cart_id: id, product_id: l.productId, color: l.color || null, option_value: l.size, qty: Math.min(10, Math.max(1, l.qty)) }));
    if (rows.length) { const { error: e2 } = await supabase.from("cart_items").insert(rows); if (e2) throw new Error(e2.message); }
    return { ok: true };
  });
}

/* ================================================================== reviews */
export async function submitReview(input: { productId: string; rating: number; title: string; body: string; images?: string[] }): Promise<Result> {
  return guarded(["customer"], async (actor) => {
    if (!isUuid(input.productId)) return { ok: false, error: "Product not found." };
    if (!(input.rating >= 1 && input.rating <= 5)) return { ok: false, error: "Choose a rating from 1 to 5." };
    const body = clampStr(input.body, 1000);
    if (body.length < 10) return { ok: false, error: "Please write at least a few words." };
    // photos must be files this customer uploaded to the review-images bucket (their own folder), at most 3
    const prefix = `${supabaseUrl}/storage/v1/object/public/review-images/${actor.id}/`;
    const images = (input.images ?? []).filter((u) => typeof u === "string" && u.startsWith(prefix) && !u.includes("..")).slice(0, 3);
    const supabase = await createClient();
    const [{ data: p }, { data: a }] = await Promise.all([
      supabase.from("profiles").select("full_name").eq("id", actor.id).single(),
      supabase.from("addresses").select("city").eq("user_id", actor.id).order("is_default", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const name = (p as { full_name: string } | null)?.full_name ?? "Customer";
    const { error } = await supabase.from("reviews").insert({
      product_id: input.productId, user_id: actor.id, rating: Math.round(input.rating), title: clampStr(input.title, 80), body,
      ...(images.length ? { images } : {}), status: "pending", verified: true, author_name: `${name.split(" ")[0]} ${name.split(" ")[1]?.[0] ?? ""}.`.replace(/ \.$/, ""), author_city: (a as { city: string } | null)?.city ?? null,
    });
    // RLS only lets verified buyers (delivered order) in, and only as 'pending'
    if (error) return { ok: false, error: /duplicate/i.test(error.message) ? "You’ve already reviewed this product." : "Only customers who received this product can review it." };
    return { ok: true };
  });
}

/* ================================================================== follows */
export async function toggleFollow(sellerId: string): Promise<Result<{ following: boolean }>> {
  return guarded(["customer"], async (actor) => {
    const supabase = await createClient();
    const { data } = await supabase.from("seller_follows").select("seller_id").eq("seller_id", sellerId).eq("user_id", actor.id).maybeSingle();
    if (data) { await supabase.from("seller_follows").delete().eq("seller_id", sellerId).eq("user_id", actor.id); return { ok: true, following: false }; }
    const { error } = await supabase.from("seller_follows").insert({ seller_id: sellerId, user_id: actor.id });
    if (error) throw new Error(error.message);
    return { ok: true, following: true };
  });
}

/* ============================================================ public forms */
export async function subscribeNewsletter(emailRaw: string): Promise<Result> {
  if (!live()) return demoResult();
  const email = normalizeEmail(emailRaw);
  if (!email) return { ok: false, error: emailError(emailRaw) ?? "Enter a valid email." };
  try {
    // ignoreDuplicates: only a genuinely new address comes back, so the welcome email (with the code) is sent once
    const { data, error } = await createAdminClient().from("newsletter_subscribers").upsert({ email }, { onConflict: "email", ignoreDuplicates: true }).select("email");
    if (error) throw new Error(error.message);
    if (data?.length) void notifyNewsletter(email);
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function sendContactMessage(input: { name: string; email: string; topic: string; message: string; phone?: string; order?: string }): Promise<Result> {
  if (!live()) return demoResult();
  const email = normalizeEmail(input.email);
  if (!email || nameError(input.name) || clampStr(input.message, 2000).length < 10) return { ok: false, error: "Please fill in your name, a valid email and a message." };
  try {
    const phone = normalizePhone(input.phone ?? "") ?? undefined, order = clampStr(input.order, 20) || undefined;
    const message = clampStr(input.message, 2000);
    // phone / order number have no column of their own — keep them with the message so nothing is lost
    const stored = [message, phone && `Phone: ${phone}`, order && `Order: ${order}`].filter(Boolean).join("\n\n");
    const { error } = await createAdminClient().from("contact_messages").insert({ name: clampStr(input.name, 80), email, topic: clampStr(input.topic, 60), message: stored });
    if (error) throw new Error(error.message);
    void notifyContact({ name: clampStr(input.name, 80), email, phone, order, topic: clampStr(input.topic, 60), message });
    return { ok: true };
  } catch (e) { return fail(e); }
}

/* ============================================================ online payment (Razorpay) */
/** Step 1: create the Razorpay order for an existing, unpaid online order and return what the payment window needs. */
export async function startPayment(orderId: string): Promise<Result<{ key: string; rzpOrderId: string; amount: number; number: string; name: string; email: string; phone: string }>> {
  return guarded(["customer"], async (actor) => {
    if (!onlinePaymentsLive()) return { ok: false, error: "Online payment isn’t available yet — please use cash on delivery." };
    if (!isUuid(orderId)) return { ok: false, error: "Order not found." };
    const supabase = await createClient();
    const { data } = await supabase.from("orders").select("id, number, total, status, payment_method, payment_status").eq("id", orderId).maybeSingle();   // RLS: only your own orders
    const o = data as { id: string; number: string; total: number; status: string; payment_method: string; payment_status: string } | null;
    if (!o) return { ok: false, error: "Order not found." };
    if (o.payment_method === "cod") return { ok: false, error: "This order is cash on delivery." };
    if (o.payment_status === "paid") return { ok: false, error: "This order is already paid." };
    if (o.status === "cancelled") return { ok: false, error: "This order was cancelled." };
    const rz = await createRzpOrder({ amountInr: o.total, receipt: o.number, notes: { order_id: o.id } });
    if (!rz.ok) return { ok: false, error: "We couldn’t start the payment. Please try again in a moment." };
    await createAdminClient().from("orders").update({ payment_ref: rz.data.id }).eq("id", o.id);   // until paid, payment_ref holds the Razorpay order id
    const { data: prof } = await supabase.from("profiles").select("full_name, email, phone").eq("id", actor.id).single();
    const p = prof as { full_name: string; email: string; phone: string | null } | null;
    return { ok: true, key: (process.env.RAZORPAY_KEY_ID?.trim() ?? ""), rzpOrderId: rz.data.id, amount: rz.data.amount, number: o.number, name: p?.full_name ?? "", email: p?.email ?? "", phone: p?.phone ?? "" };
  });
}

/** Step 2: the payment window returned success — verify the signature on the server, then mark the order paid. */
export async function confirmPayment(input: { orderId: string; rzpOrderId: string; paymentId: string; signature: string }): Promise<Result> {
  return guarded(["customer"], async (actor) => {
    if (!isUuid(input.orderId) || !input.rzpOrderId || !input.paymentId || !input.signature) return { ok: false, error: "Payment details are missing." };
    if (!verifyCheckoutSignature(input.rzpOrderId, input.paymentId, input.signature)) return { ok: false, error: "We couldn’t verify this payment. If money was deducted it will be refunded automatically." };
    const db = createAdminClient();
    const { data } = await db.from("orders").select("id, user_id, payment_ref").eq("id", input.orderId).maybeSingle();
    const o = data as { id: string; user_id: string; payment_ref: string | null } | null;
    if (!o || o.user_id !== actor.id || o.payment_ref !== input.rzpOrderId) return { ok: false, error: "This payment doesn’t match your order." };
    const { error } = await db.rpc("confirm_payment", { p_order: o.id, p_ref: input.paymentId });
    if (error) throw new Error(error.message);
    revalidatePath("/account/orders"); revalidatePath("/admin/orders");
    return { ok: true };
  });
}

/* ============================================================ Mana Deal Box pass (Razorpay) */
import type { DealPlan } from "@/lib/magic-hours";
import { PLAN_DAYS, PLAN_LABEL } from "@/lib/magic-hours";

/** Start payment for a Mana Deal Box pass. Reads the live plan prices from the admin setting so one place changes them. */
export async function startDealBoxPayment(plan: DealPlan): Promise<Result<{ key: string; rzpOrderId: string; amount: number; name: string; email: string; phone: string; plan: DealPlan; priceInr: number }>> {
  return guarded(["customer"], async (actor) => {
    if (!onlinePaymentsLive()) return { ok: false, error: "Online payment isn’t available yet — please try again shortly." };
    if (!["monthly", "quarterly", "yearly"].includes(plan)) return { ok: false, error: "Pick a valid pass." };
    const { getDealBox } = await import("@/lib/data");
    const cfg = await getDealBox();
    const priceInr = cfg.plans[plan];
    if (!priceInr || priceInr < 1) return { ok: false, error: "This pass isn’t available right now." };
    const receipt = `DB-${plan.slice(0, 3).toUpperCase()}-${Date.now().toString(36).slice(-10)}`.slice(0, 40);
    const rz = await createRzpOrder({ amountInr: priceInr, receipt, notes: { kind: "dealbox_pass", plan, user_id: actor.id } });
    if (!rz.ok) return { ok: false, error: "We couldn’t start the payment. Please try again in a moment." };
    const supabase = await createClient();
    const { data: prof } = await supabase.from("profiles").select("full_name, email, phone").eq("id", actor.id).single();
    const p = prof as { full_name: string; email: string; phone: string | null } | null;
    return { ok: true, key: (process.env.RAZORPAY_KEY_ID?.trim() ?? ""), rzpOrderId: rz.data.id, amount: rz.data.amount, plan, priceInr, name: p?.full_name ?? "", email: p?.email ?? "", phone: p?.phone ?? "" };
  });
}

/** Payment window returned success — verify the signature server-side, then grant the pass. Idempotent on payment_id. */
export async function confirmDealBoxPayment(input: { plan: DealPlan; rzpOrderId: string; paymentId: string; signature: string }): Promise<Result<{ plan: DealPlan; expiresAt: string }>> {
  return guarded(["customer"], async (actor) => {
    if (!["monthly", "quarterly", "yearly"].includes(input.plan) || !input.rzpOrderId || !input.paymentId || !input.signature) return { ok: false, error: "Payment details are missing." };
    if (!verifyCheckoutSignature(input.rzpOrderId, input.paymentId, input.signature)) return { ok: false, error: "We couldn’t verify this payment. If money was deducted it will be refunded automatically." };
    const { getDealBox } = await import("@/lib/data");
    const cfg = await getDealBox();
    const amount = cfg.plans[input.plan];
    const db = createAdminClient();
    // idempotent: if this payment already granted a pass, do not grant another
    const { data: existing } = await db.from("dealbox_passes").select("expires_at").eq("payment_id", input.paymentId).maybeSingle();
    if (existing) return { ok: true, plan: input.plan, expiresAt: (existing as { expires_at: string }).expires_at };
    const days = PLAN_DAYS[input.plan];
    const expiresAt = new Date(Date.now() + days * 86400e3).toISOString();
    const { error } = await db.from("dealbox_passes").insert({
      user_id: actor.id, plan: input.plan, amount, started_at: new Date().toISOString(), expires_at: expiresAt, payment_id: input.paymentId, rzp_order_id: input.rzpOrderId,
    });
    if (error) throw new Error(error.message);
    // fire-and-forget confirmation email, using the branded templates
    try {
      const { sendEmail, ADMIN_ORDER_EMAILS } = await import("@/lib/email/send");
      const { dealBoxPassAdminEmail, dealBoxPassEmail } = await import("@/lib/email/templates");
      const { siteUrl } = await import("@/lib/supabase/env");
      const { data: prof } = await db.from("profiles").select("email, full_name").eq("id", actor.id).single();
      const buyer = prof as { email: string; full_name: string } | null;
      if (buyer?.email) {
        const site = siteUrl();
        const planLabel = PLAN_LABEL[input.plan];
        await sendEmail({ to: buyer.email, ...dealBoxPassEmail({ name: buyer.full_name || "there", planLabel, amount, expiresAt, siteUrl: site, memberDiscountPct: cfg.memberDiscountPct }) });
        const admins = ADMIN_ORDER_EMAILS();
        if (admins.length) await sendEmail({ to: admins, ...dealBoxPassAdminEmail({ planLabel, amount, buyerEmail: buyer.email, buyerName: buyer.full_name || "", siteUrl: site }) });
      }
    } catch { /* email never blocks a successful payment */ }
    revalidatePath("/account");
    return { ok: true, plan: input.plan, expiresAt };
  });
}

/** Does this shopper have an active Deal Box pass right now? Used by the home section to swap the join button for a "Member" chip. */
export async function getDealBoxPass(): Promise<{ active: boolean; plan: DealPlan | null; expiresAt: string | null }> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("dealbox_passes").select("plan, expires_at").gt("expires_at", new Date().toISOString()).order("expires_at", { ascending: false }).limit(1).maybeSingle();
    const row = data as { plan: DealPlan; expires_at: string } | null;
    return { active: !!row, plan: row?.plan ?? null, expiresAt: row?.expires_at ?? null };
  } catch { return { active: false, plan: null, expiresAt: null }; }
}

/** Small, cacheable info used by the product page to decide whether to show the "Members pay ₹X" chip.
 *  `active` means the shopper currently has a Deal Box pass. Signed-out callers see `active: false`. */
export async function getMemberDealContext(productId: string): Promise<{ eligible: boolean; discountPct: number; memberPrice: number | null; active: boolean }> {
  try {
    const { getDealBox } = await import("@/lib/data");
    const cfg = await getDealBox();
    const eligible = cfg.memberDealIds.includes(productId);
    if (!eligible) return { eligible: false, discountPct: cfg.memberDiscountPct, memberPrice: null, active: false };
    const pass = await getDealBoxPass();
    return { eligible, discountPct: cfg.memberDiscountPct, memberPrice: null, active: pass.active };
  } catch { return { eligible: false, discountPct: 50, memberPrice: null, active: false }; }
}

/** One round-trip for everything the product page's price pills need (wallet balance + member-deal
 *  eligibility), instead of two separate client fetches racing on mount. Never throws. */
export async function getProductPricingContext(productId: string): Promise<{ walletBalance: number; memberDeal: { eligible: boolean; discountPct: number; active: boolean } }> {
  try {
    const { getDealBox } = await import("@/lib/data");
    const { getWallet } = await import("@/lib/data");
    const [wallet, cfg] = await Promise.all([getWallet().catch(() => null), getDealBox().catch(() => null)]);
    const walletBalance = Math.max(0, Math.floor(Number(wallet?.balance) || 0));
    const eligible = !!cfg?.memberDealIds.includes(productId);
    if (!eligible) return { walletBalance, memberDeal: { eligible: false, discountPct: cfg?.memberDiscountPct ?? 50, active: false } };
    const pass = await getDealBoxPass();
    return { walletBalance, memberDeal: { eligible, discountPct: cfg!.memberDiscountPct, active: pass.active } };
  } catch { return { walletBalance: 0, memberDeal: { eligible: false, discountPct: 50, active: false } }; }
}

export interface DealBoxPassRow { id: string; plan: DealPlan; amount: number; startedAt: string; expiresAt: string; active: boolean }
/** All passes the current shopper has ever bought, newest first. The first row with `active: true` is their current pass. */
export async function getMyDealBoxPasses(): Promise<DealBoxPassRow[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("dealbox_passes").select("id, plan, amount, started_at, expires_at").order("started_at", { ascending: false }).limit(30);
    const now = Date.now();
    return ((data ?? []) as { id: string; plan: DealPlan; amount: number; started_at: string; expires_at: string }[])
      .map((r) => ({ id: r.id, plan: r.plan, amount: r.amount, startedAt: r.started_at, expiresAt: r.expires_at, active: new Date(r.expires_at).getTime() > now }));
  } catch { return []; }
}

/* ============================================================ referrals */
export interface ReferralSummary { code: string; link: string; shareMessage: string; invited: number; converted: number; earnedInr: number }
/** The current customer's referral code, share-ready link and simple stats. Never throws. */
export async function getMyReferral(): Promise<ReferralSummary> {
  const empty: ReferralSummary = { code: "", link: "", shareMessage: "", invited: 0, converted: 0, earnedInr: 0 };
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return empty;
    const admin = createAdminClient();
    const [{ data: me }, { data: invitedRows }, { data: rewards }] = await Promise.all([
      supabase.from("profiles").select("referral_code").eq("id", user.id).maybeSingle(),
      // RLS: a customer can read their own profile only, so count via admin for the "invited" number
      admin.from("profiles").select("id", { count: "exact", head: true }).eq("referred_by", user.id),
      supabase.from("referrals").select("reward_inr").eq("referrer_id", user.id),
    ]);
    let code = (me as { referral_code: string | null } | null)?.referral_code ?? "";
    // Self-heal: some accounts predate the referral_code backfill trigger. Mint their code now
    // (same shape as make_referral_code SQL: first 8 chars of the UUID, uppercased).
    if (!code) {
      const generated = user.id.replace(/-/g, "").slice(0, 8).toUpperCase();
      const { error } = await admin.from("profiles").update({ referral_code: generated }).eq("id", user.id);
      if (!error) code = generated;
    }
    if (!code) return empty;
    const site = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://manabrand.co.in";
    const link = `${site.replace(/\/+$/, "")}/r/${code}`;
    const invited = (invitedRows as unknown as { count: number } | null)?.count ?? 0;
    const converted = (rewards ?? []).length;
    const earnedInr = (rewards as { reward_inr: number }[] ?? []).reduce((a, r) => a + (r.reward_inr || 0), 0);
    const shareMessage = `Shop local fashion on ManaBrand — I'll earn ₹50 and you'll get a ₹500 welcome gift in your wallet: ${link}`;
    return { code, link, shareMessage, invited, converted, earnedInr };
  } catch { return empty; }
}

/* ============================================================ Deal Box passes — admin */
export interface AdminDealBoxPassRow { id: string; user: { id: string; name: string; email: string; phone: string | null }; plan: DealPlan; amount: number; startedAt: string; expiresAt: string; active: boolean; daysLeft: number }
export interface AdminDealBoxSummary { totalPasses: number; activeMembers: number; totalRevenueInr: number; byPlan: { monthly: number; quarterly: number; yearly: number } }
/** Admin view: every Deal Box pass ever bought + a small summary. Read-only. Admin-only via actor role check. */
export async function adminGetDealBoxPasses(): Promise<{ passes: AdminDealBoxPassRow[]; summary: AdminDealBoxSummary }> {
  const empty = { passes: [], summary: { totalPasses: 0, activeMembers: 0, totalRevenueInr: 0, byPlan: { monthly: 0, quarterly: 0, yearly: 0 } } };
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || (user.app_metadata as { role?: string })?.role !== "admin") return empty;
    const admin = createAdminClient();
    const { data: rows } = await admin.from("dealbox_passes").select("id, user_id, plan, amount, started_at, expires_at").order("started_at", { ascending: false }).limit(500);
    const list = (rows ?? []) as { id: string; user_id: string; plan: DealPlan; amount: number; started_at: string; expires_at: string }[];
    const userIds = [...new Set(list.map((r) => r.user_id))];
    const { data: profs } = userIds.length ? await admin.from("profiles").select("id, full_name, email, phone").in("id", userIds) : { data: [] };
    const byId = new Map(((profs ?? []) as { id: string; full_name: string | null; email: string | null; phone: string | null }[]).map((p) => [p.id, p]));
    const now = Date.now();
    const passes: AdminDealBoxPassRow[] = list.map((r) => {
      const p = byId.get(r.user_id);
      const expMs = new Date(r.expires_at).getTime();
      return {
        id: r.id,
        user: { id: r.user_id, name: p?.full_name ?? "—", email: p?.email ?? "—", phone: p?.phone ?? null },
        plan: r.plan, amount: r.amount, startedAt: r.started_at, expiresAt: r.expires_at,
        active: expMs > now,
        daysLeft: Math.max(0, Math.ceil((expMs - now) / 86400e3)),
      };
    });
    const byPlan = { monthly: 0, quarterly: 0, yearly: 0 };
    let totalRevenueInr = 0;
    for (const r of list) { byPlan[r.plan] += 1; totalRevenueInr += r.amount; }
    const activeMembers = new Set(passes.filter((p) => p.active).map((p) => p.user.id)).size;
    return { passes, summary: { totalPasses: list.length, activeMembers, totalRevenueInr, byPlan } };
  } catch { return empty; }
}

/* ============================================================ referrals — admin */
export interface AdminReferralRow { id: string; referrer: { id: string; name: string; email: string; code: string | null }; referred: { id: string; name: string; email: string; createdAt: string }; firstOrderId: string | null; firstOrderNumber: string | null; reward: number; createdAt: string }
export interface AdminReferralInviter { id: string; name: string; email: string; code: string; invited: number; converted: number; earnedInr: number }
/** Admin view: every awarded referral + every customer who has sent at least one invite. Read-only.
 *  Must be called from an admin-guarded page (the page checks the actor's role). */
export async function adminGetReferrals(): Promise<{ awarded: AdminReferralRow[]; inviters: AdminReferralInviter[]; totalRewardInr: number }> {
  const empty = { awarded: [], inviters: [], totalRewardInr: 0 };
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || (user.app_metadata as { role?: string })?.role !== "admin") return empty;
    const admin = createAdminClient();
    const [{ data: refs }, { data: profs }] = await Promise.all([
      admin.from("referrals").select("id, referrer_id, referred_id, first_order_id, reward_inr, created_at").order("created_at", { ascending: false }).limit(500),
      admin.from("profiles").select("id, full_name, email, referral_code, referred_by").eq("role", "customer"),
    ]);
    const rows = (refs ?? []) as { id: string; referrer_id: string; referred_id: string; first_order_id: string | null; reward_inr: number; created_at: string }[];
    const people = (profs ?? []) as { id: string; full_name: string | null; email: string | null; referral_code: string | null; referred_by: string | null }[];
    const byId = new Map(people.map((p) => [p.id, p]));
    const orderIds = rows.map((r) => r.first_order_id).filter(Boolean) as string[];
    const { data: orders } = orderIds.length ? await admin.from("orders").select("id, number").in("id", orderIds) : { data: [] };
    const orderNo = new Map(((orders ?? []) as { id: string; number: string }[]).map((o) => [o.id, o.number]));

    const awarded: AdminReferralRow[] = rows.map((r) => {
      const er = byId.get(r.referrer_id); const ed = byId.get(r.referred_id);
      return {
        id: r.id,
        referrer: { id: r.referrer_id, name: er?.full_name ?? "—", email: er?.email ?? "—", code: er?.referral_code ?? null },
        referred: { id: r.referred_id, name: ed?.full_name ?? "—", email: ed?.email ?? "—", createdAt: r.created_at },
        firstOrderId: r.first_order_id,
        firstOrderNumber: r.first_order_id ? orderNo.get(r.first_order_id) ?? null : null,
        reward: r.reward_inr,
        createdAt: r.created_at,
      };
    });

    const invitedCount = new Map<string, number>();
    for (const p of people) if (p.referred_by) invitedCount.set(p.referred_by, (invitedCount.get(p.referred_by) ?? 0) + 1);
    const convertedByReferrer = new Map<string, { n: number; earned: number }>();
    for (const r of rows) {
      const prev = convertedByReferrer.get(r.referrer_id) ?? { n: 0, earned: 0 };
      prev.n += 1; prev.earned += r.reward_inr;
      convertedByReferrer.set(r.referrer_id, prev);
    }
    const inviterIds = new Set<string>([...invitedCount.keys(), ...convertedByReferrer.keys()]);
    const inviters: AdminReferralInviter[] = [...inviterIds].map((id) => {
      const p = byId.get(id); const c = convertedByReferrer.get(id);
      return { id, name: p?.full_name ?? "—", email: p?.email ?? "—", code: p?.referral_code ?? "", invited: invitedCount.get(id) ?? 0, converted: c?.n ?? 0, earnedInr: c?.earned ?? 0 };
    }).sort((a, b) => b.invited - a.invited || b.converted - a.converted);

    // Only the referrer is paid now (friend gets the usual ₹500 welcome instead), so total payout = sum of rewards.
    const totalRewardInr = rows.reduce((a, r) => a + (r.reward_inr || 0), 0);
    return { awarded, inviters, totalRewardInr };
  } catch { return empty; }
}

/* ============================================================ wallet (read-only)
 *  A tiny read-only lookup so the product page can show the "best price with your wallet" line without being made
 *  dynamic. Signed-out visitors get 0. Never throws. */
export async function getWalletBalance(): Promise<number> {
  try {
    const { getWallet } = await import("@/lib/data");
    const w = await getWallet();
    return Math.max(0, Math.floor(Number(w?.balance) || 0));
  } catch { return 0; }
}

/* ============================================================ back-in-stock alerts */
export async function subscribeStockAlert(input: { productId: string; size: string; email: string }): Promise<Result> {
  if (!live()) return demoResult();
  const email = normalizeEmail(input.email);
  if (!email || !isUuid(input.productId)) return { ok: false, error: "Enter a valid email address." };
  try {
    const { error } = await createAdminClient().from("stock_alerts").upsert(
      { product_id: input.productId, option_value: clampStr(input.size, 30), email }, { onConflict: "product_id,option_value,email", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) { return fail(e); }
}
