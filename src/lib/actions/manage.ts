"use server";

import { signUpErrorMessage } from "@/lib/auth/errors";
import { normalizeDealBox } from "@/lib/magic-hours";
import { revalidatePath } from "next/cache";
import { passwordError, normalizeEmail, normalizePhone, nameError } from "@/lib/auth/validation";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { clampStr, demoResult, fail, friendly, guarded, isUuid, live, slugify, type Result } from "./common";
import { lockoutStatus, recordAttempt, clientIp } from "@/lib/auth/throttle";
import { DEFAULT_PERMISSIONS, mergePermissions } from "@/lib/permissions";
import { sendEmail, SUPPORT_EMAIL } from "@/lib/email/send";
import { adminMessageEmail } from "@/lib/email/templates";
import { normalizeShipping } from "@/lib/delivery";
import { normalizePromo } from "@/lib/promo";
import { normalizeMaintenance } from "@/lib/maintenance";
import { UNISEX_TAG } from "@/lib/unisex";
import { siteUrl } from "@/lib/supabase/env";
import { notifyRestock, notifyReturnStatus, notifySellerApplied, notifySellerDecision, notifyOrderStatus } from "@/lib/email/notify";
import type { SellerPermissions } from "@/types";
import { clearDataCache } from "@/lib/data/cache";
import { cancelOrder } from "./store";

/** For admin / seller screens only (orders, payouts, customers, notifications…): refresh those screens, leave the shop cache alone. */
const bust = (...paths: string[]) => {
  paths.forEach((p) => revalidatePath(p, "layout"));
};
/** For changes shoppers can see (products, prices, stock, categories, banners, coupons, settings, reviews, seller pages):
 *  also drops the shared shop cache so the shop shows it at once. Every shop page regenerated afterwards is an ISR write on Vercel,
 *  so use this only when the shop really changes. */
const bustStore = (...paths: string[]) => {
  clearDataCache();
  bust(...paths);
};

/** The signed-in seller's store + what the admin allows them to do. Works even before the permissions column exists (defaults). */
async function mySeller(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  let r = await supabase.from("sellers").select("id, status, permissions").eq("owner_id", userId).maybeSingle();
  if (r.error) r = (await supabase.from("sellers").select("id, status").eq("owner_id", userId).maybeSingle()) as typeof r;
  const row = r.data as { id: string; status: string; permissions?: unknown } | null;
  return row ? { id: row.id, status: row.status, perms: mergePermissions(row.permissions) } : null;
}
const DENIED = (what: string) => ({ ok: false as const, error: `${what} isn’t enabled for your store. Ask the ManaBrand team to switch it on.` });

/* ============================================================ order flow */
/** Shared by admin and seller. The database decides who may make which step (set_order_status). */
export async function setOrderStatus(orderId: string, status: string, note?: string): Promise<Result> {
  return guarded(["admin", "seller"], async () => {
    if (!isUuid(orderId)) return { ok: false, error: "Order not found." };
    const { error } = await (await createClient()).rpc("set_order_status", { p_order: orderId, p_status: status, p_note: clampStr(note, 200) || null });
    if (error) throw new Error(error.message);
    void notifyOrderStatus(orderId, status);
    // only a cancellation puts stock back on the shelf; the other steps change nothing shoppers see
    (status === "cancelled" ? bustStore : bust)("/admin", "/seller", "/account");
    return { ok: true };
  });
}
export async function addOrderNote(orderId: string, body: string): Promise<Result> {
  return guarded(["admin"], async (actor) => {
    const text = clampStr(body, 1000); if (!text) return { ok: false, error: "Write a note first." };
    const { error } = await (await createClient()).from("order_notes").insert({ order_id: orderId, author_id: actor.id, body: text });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
}
/** Own delivery: the person delivering and an optional tracking / reference number, typed in by hand. */
export async function setShipment(orderId: string, courier: string, tracking: string): Promise<Result> {
  return guarded(["admin", "seller"], async (actor) => {
    if (!isUuid(orderId)) return { ok: false, error: "Order not found." };
    const db = createAdminClient();
    if (actor.role === "seller") {
      const me = await mySeller(await createClient(), actor.id);
      const { data } = me ? await db.from("order_items").select("id").eq("order_id", orderId).eq("seller_id", me.id).limit(1) : { data: [] };
      if (!data?.length) return { ok: false, error: "You can only update orders that include your products." };
    }
    const { error } = await db.from("orders").update({ courier: clampStr(courier, 60) || "ManaBrand Delivery", awb: clampStr(tracking, 60) || null }).eq("id", orderId);
    if (error) throw new Error(error.message);
    bust("/admin", "/seller", "/account"); return { ok: true };
  });
}
/**
 * Cash on delivery: the cash has been handed over (or not). Marks the order paid / pending. Delivering a COD order marks it paid on its own;
 * this switch is for when the cash is collected at another time, or to undo a mistake. Only cash-on-delivery orders, and never a cancelled one.
 */
export async function setCodCollected(orderId: string, collected: boolean): Promise<Result> {
  return guarded(["admin", "seller"], async (actor) => {
    if (!isUuid(orderId)) return { ok: false, error: "Order not found." };
    const db = createAdminClient();
    if (actor.role === "seller") {
      const me = await mySeller(await createClient(), actor.id);
      const { data } = me ? await db.from("order_items").select("id").eq("order_id", orderId).eq("seller_id", me.id).limit(1) : { data: [] };
      if (!data?.length) return { ok: false, error: "You can only update orders that include your products." };
    }
    const { data: o } = await db.from("orders").select("id, status, payment_method").eq("id", orderId).maybeSingle();
    if (!o) return { ok: false, error: "Order not found." };
    if (o.payment_method !== "cod") return { ok: false, error: "This is not a cash-on-delivery order." };
    if (o.status === "cancelled") return { ok: false, error: "This order is cancelled." };
    const { error } = await db.from("orders").update({ payment_status: collected ? "paid" : "pending" }).eq("id", orderId);
    if (error) throw new Error(error.message);
    await db.from("order_events").insert({ order_id: orderId, status: o.status, note: collected ? "Cash on delivery: cash collected" : "Cash on delivery: marked as not collected" });
    bust("/admin", "/seller", "/account"); return { ok: true };
  });
}
/**
 * Admin: delete an order for good — the order, its items, timeline, notes and any exchange requests are removed from the database.
 * An order that is still in progress is CANCELLED first (so stock goes back on the shelf and wallet money / an online payment is returned),
 * then deleted. What was deleted is written to the audit log. Wallet history and reviews stay; they just no longer point at the order.
 */
export async function deleteOrder(orderId: string): Promise<Result> {
  return guarded(["admin"], async (actor) => {
    if (!isUuid(orderId)) return { ok: false, error: "Order not found." };
    const db = createAdminClient();
    const { data: o } = await db.from("orders").select("id, number, status, total, payment_method, payment_status, user_id, created_at").eq("id", orderId).maybeSingle();
    if (!o) return { ok: false, error: "This order was already deleted." };
    const wasActive = ["placed", "confirmed", "packed", "shipped", "out_for_delivery"].includes(o.status);
    if (wasActive) {
      const c = await cancelOrder(orderId, "Order removed by ManaBrand");
      if (!c.ok) return { ok: false, error: `This order is still in progress and could not be cancelled first (${c.error ?? "unknown error"}). Cancel it, then delete it.` };
    }
    const { error } = await db.from("orders").delete().eq("id", orderId);
    if (error) throw new Error(error.message);
    await db.from("audit_log").insert({ actor_id: actor.id, action: "order.delete", entity: "order", entity_id: orderId, diff: { number: o.number, status: o.status, total: o.total, payment: `${o.payment_method} / ${o.payment_status}`, customer: o.user_id, placed: o.created_at } });
    // only an order that was still open put stock back on the shelf; deleting a finished one changes nothing shoppers see
    (wasActive ? bustStore : bust)("/admin", "/seller", "/account"); return { ok: true };
  });
}
/** Admin: add (positive) or take away (negative) wallet money for a customer, with a note. Never below zero. */
export async function adjustWallet(userId: string, amount: number, note: string): Promise<Result> {
  return guarded(["admin"], async () => {
    const n = Math.trunc(Number(amount));
    if (!isUuid(userId) || !Number.isFinite(n) || n === 0 || Math.abs(n) > 100000) return { ok: false, error: "Enter an amount between ₹1 and ₹1,00,000." };
    const why = clampStr(note, 120);
    if (why.length < 3) return { ok: false, error: "Add a short reason." };
    const db = createAdminClient();
    if (n < 0) {
      const { data } = await db.from("wallet_transactions").select("amount").eq("user_id", userId);
      const bal = ((data ?? []) as { amount: number }[]).reduce((a, r) => a + r.amount, 0);
      if (bal + n < 0) return { ok: false, error: `The wallet only has ₹${bal}.` };
    }
    const { error } = await db.from("wallet_transactions").insert({ user_id: userId, amount: n, kind: "adjust", note: why });
    if (error) throw new Error(error.message);
    bust("/admin", "/account"); return { ok: true };
  });
}
/** Add a teammate who can sign in to the admin panel. Only a "Super admin" may do this. */
export async function addTeamMember(input: { name: string; email: string; password: string; role: string }): Promise<Result> {
  return guarded(["admin"], async (actor) => {
    const db = createAdminClient();
    const { data: me } = await db.from("admin_members").select("admin_role").eq("user_id", actor.id).maybeSingle();
    if ((me as { admin_role?: string } | null)?.admin_role !== "Super admin") return { ok: false, error: "Only a Super admin can add teammates." };
    const email = normalizeEmail(input.email), pw = passwordError(input.password);
    if (!email || nameError(input.name)) return { ok: false, error: "Enter a name and a valid email." };
    if (pw) return { ok: false, error: `Password: ${pw}` };
    const role = ["Super admin", "Operations", "Support", "Marketing"].includes(input.role) ? input.role : "Support";
    const { error } = await db.auth.admin.createUser({ email, password: input.password, email_confirm: true,
      user_metadata: { full_name: clampStr(input.name, 80) }, app_metadata: { provisioned_by: "mana-server", role: "admin", admin_role: role } });
    if (error) { console.error("[team] could not create the account:", error.message); return { ok: false, error: /already|registered/i.test(error.message) ? "That email already has an account." : "We couldn’t create the account — the database setup may be incomplete (see Vercel logs)." }; }
    bust("/admin"); return { ok: true };
  });
}
/** Remove a teammate's access (their admin account is deleted). Only a Super admin; never yourself. */
export async function removeTeamMember(userId: string): Promise<Result> {
  return guarded(["admin"], async (actor) => {
    const db = createAdminClient();
    const { data: me } = await db.from("admin_members").select("admin_role").eq("user_id", actor.id).maybeSingle();
    if ((me as { admin_role?: string } | null)?.admin_role !== "Super admin") return { ok: false, error: "Only a Super admin can remove teammates." };
    if (!isUuid(userId) || userId === actor.id) return { ok: false, error: "You can’t remove yourself." };
    const { data: target } = await db.from("admin_members").select("user_id").eq("user_id", userId).maybeSingle();
    if (!target) return { ok: false, error: "That person isn’t on the team." };
    const { error } = await db.auth.admin.deleteUser(userId);
    if (error) throw new Error(error.message);
    bust("/admin"); return { ok: true };
  });
}
/** Admin → customer: send a personal email from the customer page (replies go to the support inbox). */
export async function emailCustomer(userId: string, subject: string, message: string): Promise<Result> {
  return guarded(["admin"], async () => {
    const subj = clampStr(subject, 120), body = clampStr(message, 3000);
    if (!isUuid(userId) || subj.length < 3 || body.length < 5) return { ok: false, error: "Add a subject and a message." };
    const { data } = await createAdminClient().from("profiles").select("email, full_name").eq("id", userId).maybeSingle();
    const c = data as { email: string; full_name: string } | null;
    if (!c?.email) return { ok: false, error: "This customer has no email address." };
    const res = await sendEmail({ to: c.email, replyTo: SUPPORT_EMAIL()[0], ...adminMessageEmail({ name: c.full_name, subject: subj, message: body, siteUrl: siteUrl() }) });
    return res.ok ? { ok: true } : { ok: false, error: "The email could not be sent. Check the Resend settings." };
  });
}
/** Admin → customer: send the same "forgot PIN" reset-link email the customer could request themselves.
 *  Nothing is stored or changed here — it just saves the customer a trip to the forgot-PIN page. */
export async function adminResetCustomerPin(userId: string): Promise<Result> {
  return guarded(["admin"], async () => {
    if (!isUuid(userId)) return { ok: false, error: "Customer not found." };
    const { data } = await createAdminClient().from("profiles").select("email").eq("id", userId).maybeSingle();
    const email = (data as { email: string } | null)?.email;
    if (!email) return { ok: false, error: "This customer has no email address on file." };
    const { requestPinReset } = await import("@/lib/auth/actions");
    const res = await requestPinReset(email);
    return res.ok ? { ok: true } : { ok: false, error: res.error ?? "Could not send the reset link." };
  });
}
export async function decideReturn(returnId: string, status: "approved" | "rejected" | "picked_up" | "refunded"): Promise<Result> {
  return guarded(["admin", "seller"], async () => {
    const { error } = await (await createClient()).rpc("decide_return", { p_return: returnId, p_status: status });
    if (error) throw new Error(error.message);
    void notifyReturnStatus(returnId, status);
    bust("/admin", "/seller", "/account");
    return { ok: true };
  });
}

/* ================================================================ products */
export interface ProductInput {
  id?: string; name: string; categorySlug: string; subcategory?: string; description: string; material?: string;
  price: number; mrp: number; optionLabel: string; colors: { name: string; hex: string; price?: number; mrp?: number; title?: string; listed?: boolean }[];
  /** one entry per colour + size: how many units of that size exist in that colour */
  options: { color: string; value: string; stock: number }[];
  publish: boolean; sellerId?: string; featured?: boolean; unisex?: boolean; seoTitle?: string; seoDescription?: string;
}

export async function saveProduct(input: ProductInput): Promise<Result<{ id: string }>> {
  return guarded(["admin", "seller"], async (actor) => {
    const supabase = await createClient();
    const name = clampStr(input.name, 140);
    if (name.length < 3) return { ok: false, error: "Give your product a clear name." };
    if (clampStr(input.description, 600).length < 20) return { ok: false, error: "Describe the product in at least 20 characters." };
    if (!(input.price > 0) || input.mrp < input.price) return { ok: false, error: "MRP must be at least the selling price." };
    if (!input.options.length) return { ok: false, error: "Add at least one size / option." };
    if (!input.colors.length) return { ok: false, error: "Add at least one colour." };

    // who owns it
    let sellerId = input.sellerId;
    let sellerPerms: SellerPermissions = DEFAULT_PERMISSIONS;
    if (actor.role === "seller") {
      const me = await mySeller(supabase, actor.id);
      if (!me) return { ok: false, error: "Seller account not found." };
      if (me.status !== "active") return { ok: false, error: "Your store is awaiting approval — you can list products once it’s approved." };
      if (!me.perms.add_products) return DENIED("Adding and editing products");
      sellerId = me.id; sellerPerms = me.perms;
    }
    if (!isUuid(sellerId)) return { ok: false, error: "Choose a seller." };

    const { data: cat } = await supabase.from("categories").select("id, photo_kind").eq("slug", input.categorySlug).maybeSingle();
    if (!cat) return { ok: false, error: "Choose a category." };
    const catRow = cat as { id: string; photo_kind: string };
    let subId: string | null = null;
    if (input.subcategory) {
      const { data: sub } = await supabase.from("subcategories").select("id").eq("category_id", catRow.id).eq("name", input.subcategory).maybeSingle();
      subId = (sub as { id: string } | null)?.id ?? null;
    }

    const isAdmin = actor.role === "admin";
    // admin: publishes directly. seller: goes live only if the admin allowed "publish without review", otherwise waits for review
    const status = isAdmin ? (input.publish ? "active" : "draft") : input.publish ? (sellerPerms.publish_directly ? "active" : "pending_review") : "draft";
    const fields = {
      name, description: clampStr(input.description, 600), material: clampStr(input.material, 200), price: Math.round(input.price), mrp: Math.round(input.mrp),
      option_label: clampStr(input.optionLabel, 20) || "Standard", category_id: catRow.id, subcategory_id: subId, photo_kind: catRow.photo_kind, status,
      // only written when filled in, so saving still works on a database that has not had the SEO columns added yet
      ...(input.seoTitle?.trim() || input.seoDescription?.trim() ? { seo_title: clampStr(input.seoTitle, 70) || null, seo_description: clampStr(input.seoDescription, 170) || null } : {}),
      ...(isAdmin && input.featured !== undefined ? { badges: input.featured ? ["bestseller"] : [] } : {}),
    };

    // "Unisex" (admin only) is the tag "unisex" on the product: it then shows in the Men and the Women section
    let tagsPatch: { tags: string[] } | Record<string, never> = {};
    if (isAdmin && input.unisex !== undefined && input.id && isUuid(input.id)) {
      const { data: cur } = await supabase.from("products").select("tags").eq("id", input.id).maybeSingle();
      const rest = ((cur as { tags: string[] | null } | null)?.tags ?? []).filter((t) => t !== UNISEX_TAG);
      tagsPatch = { tags: input.unisex ? [...rest, UNISEX_TAG] : rest };
    }

    let id = input.id;
    if (id && isUuid(id)) {
      const { error } = await supabase.from("products").update({ ...fields, ...tagsPatch, ...(isAdmin ? { seller_id: sellerId } : {}) }).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { data, error } = await supabase.from("products").insert({ ...fields, seller_id: sellerId, slug: `${slugify(name)}-${Math.random().toString(36).slice(2, 6)}`, tags: [input.categorySlug, (input.subcategory ?? "").toLowerCase(), ...(isAdmin && input.unisex ? [UNISEX_TAG] : [])].filter(Boolean) }).select("id").single();
      if (error) throw new Error(error.message);
      id = (data as { id: string }).id;
    }

    // colours: upsert by name so product_images.color_id links survive edits
    const wantedColors = input.colors.slice(0, 20).map((c, i) => ({ name: clampStr(c.name, 30), hex: /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : "#d9d3c7", sort: i, price: c.price != null && c.price > 0 ? Math.floor(c.price) : null, mrp: c.mrp != null && c.mrp > 0 ? Math.floor(c.mrp) : null, title: c.title?.trim() ? clampStr(c.title, 120) : null, listed: i > 0 && c.listed === true }));
    const { data: existingColors } = await supabase.from("product_colors").select("id, name").eq("product_id", id);
    const existing = (existingColors ?? []) as { id: string; name: string }[];
    const existingByName = new Map(existing.map((c) => [c.name, c.id]));
    const wantedNames = new Set(wantedColors.map((c) => c.name));
    const toDelete = existing.filter((c) => !wantedNames.has(c.name)).map((c) => c.id);
    if (toDelete.length) await supabase.from("product_colors").delete().in("id", toDelete);
    for (const c of wantedColors) {
      const eid = existingByName.get(c.name);
      if (eid) {
        const { error } = await supabase.from("product_colors").update({ hex: c.hex, sort: c.sort, price: c.price, mrp: c.mrp, title: c.title, listed: c.listed }).eq("id", eid);
        if (error) return { ok: false, error: `Colours: ${friendly(error.message)}` };
      } else {
        const { error } = await supabase.from("product_colors").insert({ product_id: id, ...c });
        if (error) return { ok: false, error: `Colours: ${friendly(error.message)}` };
      }
    }

    // stock: one row per colour + size. Upsert, then drop rows that are no longer wanted — never a moment with no stock rows.
    const { data: colorRows } = await supabase.from("product_colors").select("id, name").eq("product_id", id);
    const colorId = new Map(((colorRows ?? []) as { id: string; name: string }[]).map((c) => [c.name, c.id]));
    const sizeOrder = new Map<string, number>();
    const wanted = new Map<string, { product_id: string; color_id: string; value: string; stock: number; sort: number }>();
    for (const o of input.options.slice(0, 20 * 40)) {
      const value = clampStr(o.value, 30), cid = colorId.get(clampStr(o.color, 30));
      if (!value || !cid) continue;
      if (!sizeOrder.has(value)) sizeOrder.set(value, sizeOrder.size);
      wanted.set(`${cid}|${value}`, { product_id: id!, color_id: cid, value, stock: Math.max(0, Math.floor(Number(o.stock) || 0)), sort: sizeOrder.get(value)! });
    }
    if (!wanted.size) return { ok: false, error: "Add stock for at least one colour and size." };
    const { error: o1Error } = await supabase.from("product_options").upsert([...wanted.values()], { onConflict: "product_id,color_id,value" });
    if (o1Error) return { ok: false, error: `Stock: ${friendly(o1Error.message)}` };
    const { data: oldOpts } = await supabase.from("product_options").select("id, color_id, value").eq("product_id", id);
    const stale = ((oldOpts ?? []) as { id: string; color_id: string; value: string }[]).filter((o) => !wanted.has(`${o.color_id}|${o.value}`)).map((o) => o.id);
    if (stale.length) await supabase.from("product_options").delete().in("id", stale);

    void notifyRestock(id!);
    bustStore("/admin", "/seller", "/shop", "/product");
    return { ok: true, id: id! };
  });
}

/** Archive rather than delete when the product already appears on orders. */
export async function removeProduct(id: string): Promise<Result<{ archived: boolean }>> {
  return guarded(["admin", "seller"], async () => {
    const supabase = await createClient();
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (!error) { bustStore("/admin", "/seller", "/shop"); return { ok: true, archived: false }; }
    if (/foreign key/i.test(error.message)) {
      const { error: e2 } = await supabase.from("products").update({ status: "draft" }).eq("id", id);
      if (e2) throw new Error(e2.message);
      bustStore("/admin", "/seller", "/shop"); return { ok: true, archived: true };
    }
    throw new Error(error.message);
  });
}

export async function setProductStatus(id: string, status: "active" | "draft"): Promise<Result> {
  return guarded(["admin", "seller"], async (actor) => {
    // a seller may always pause (→ draft). Putting a product live: straight away only if the admin allowed "publish without review", otherwise it goes to review
    const supabase = await createClient();
    let next: "active" | "draft" | "pending_review" = status;
    if (actor.role === "seller") {
      const me = await mySeller(supabase, actor.id);
      if (!me || me.status !== "active") return { ok: false, error: "Your store isn’t active." };
      if (status === "active") { if (!me.perms.add_products) return DENIED("Publishing products"); next = me.perms.publish_directly ? "active" : "pending_review"; }
    }
    const { error } = await supabase.from("products").update({ status: next }).eq("id", id);
    if (error) throw new Error(error.message);
    bustStore("/admin", "/seller", "/shop");
    return { ok: true };
  });
}

export async function addProductImages(productId: string, urls: string[], colorName?: string): Promise<Result> {
  return guarded(["admin", "seller"], async () => {
    const supabase = await createClient();
    let colorId: string | null = null;
    if (colorName) {
      const { data } = await supabase.from("product_colors").select("id").eq("product_id", productId).eq("name", colorName).maybeSingle();
      colorId = data?.id ?? null;
    }
    const { count } = await supabase.from("product_images").select("*", { count: "exact", head: true }).eq("product_id", productId);
    const start = count ?? 0;
    const rows = urls.slice(0, 6).map((url, i) => ({ product_id: productId, url, sort: start + i, is_cover: start + i === 0, color_id: colorId }));
    const { error } = await supabase.from("product_images").insert(rows);
    if (error) throw new Error(error.message);
    bustStore("/admin", "/seller", "/shop", "/product");
    return { ok: true };
  });
}
export async function removeProductImage(imageId: string): Promise<Result> {
  return guarded(["admin", "seller"], async () => {
    const { error } = await (await createClient()).from("product_images").delete().eq("id", imageId);
    if (error) throw new Error(error.message);
    bustStore("/admin", "/seller", "/product");
    return { ok: true };
  });
}

/* ========================================================== seller inventory */
export async function updateInventory(updates: { productId: string; color: string; value: string; stock: number }[]): Promise<Result<{ updated: number }>> {
  return guarded(["admin", "seller"], async (actor) => {
    const supabase = await createClient();
    if (actor.role === "seller") { const me = await mySeller(supabase, actor.id); if (!me || me.status !== "active") return { ok: false, error: "Your store isn’t active." }; if (!me.perms.manage_inventory) return DENIED("Stock management"); }
    let n = 0;
    const productIds = [...new Set(updates.map((u) => u.productId).filter(isUuid))];
    const { data: colorRows } = productIds.length ? await supabase.from("product_colors").select("id, product_id, name").in("product_id", productIds) : { data: [] };
    const colorId = new Map(((colorRows ?? []) as { id: string; product_id: string; name: string }[]).map((c) => [`${c.product_id}|${c.name}`, c.id]));
    for (const u of updates.slice(0, 500)) {
      const cid = colorId.get(`${u.productId}|${u.color}`);
      if (!isUuid(u.productId) || !cid) continue;
      const { error } = await supabase.from("product_options").update({ stock: Math.max(0, Math.floor(u.stock)) }).eq("product_id", u.productId).eq("color_id", cid).eq("value", u.value);
      if (error) throw new Error(error.message);
      n++;
    }
    // stock went up → email anyone who asked to be told when it is back
    new Set(updates.filter((u) => u.stock > 0 && isUuid(u.productId)).map((u) => u.productId)).forEach((id) => void notifyRestock(id));
    bustStore("/seller", "/admin", "/shop");
    return { ok: true, updated: n };
  });
}

/* ================================================================= catalogue */
export async function saveCategory(input: { id?: string; name: string; tagline: string; group?: string }): Promise<Result> {
  return guarded(["admin"], async () => {
    const name = clampStr(input.name, 40); if (!name) return { ok: false, error: "Category name is required." };
    const supabase = await createClient();
    const row = { name, tagline: clampStr(input.tagline, 80) };
    const { error } = input.id && isUuid(input.id) ? await supabase.from("categories").update(row).eq("id", input.id)
                                                   : await supabase.from("categories").insert({ ...row, slug: input.group === "men" || input.group === "women" ? `${input.group}-${slugify(name)}` : slugify(name) });
    if (error) throw new Error(error.message);
    bustStore("/admin", "/shop"); return { ok: true };
  });
}
export async function addSubcategory(categoryId: string, name: string): Promise<Result> {
  return guarded(["admin"], async () => {
    const n = clampStr(name, 40); if (!n) return { ok: false, error: "Enter a name." };
    const { error } = await (await createClient()).from("subcategories").insert({ category_id: categoryId, name: n });
    if (error) throw new Error(error.message);
    bustStore("/admin", "/shop"); return { ok: true };
  });
}
export async function removeSubcategory(categoryId: string, name: string): Promise<Result> {
  return guarded(["admin"], async () => {
    const { error } = await (await createClient()).from("subcategories").delete().eq("category_id", categoryId).eq("name", name);
    if (error) throw new Error(error.message);
    bustStore("/admin", "/shop"); return { ok: true };
  });
}

/* ================================================================== coupons */
export async function saveCoupon(input: { id?: string; code: string; type: "percent" | "flat" | "shipping"; value: number; minOrder: number; usageLimit: number; expires: string; description?: string }): Promise<Result> {
  return guarded(["admin"], async () => {
    const code = clampStr(input.code, 14).toUpperCase();
    if (!/^[A-Z0-9]{4,14}$/.test(code)) return { ok: false, error: "Code must be 4–14 letters or digits." };
    if (input.type === "percent" && !(input.value > 0 && input.value <= 80)) return { ok: false, error: "Percent must be between 1 and 80." };
    const row = { code, type: input.type, value: Math.max(0, Math.floor(input.value)), min_order: Math.max(0, Math.floor(input.minOrder)), usage_limit: Math.max(1, Math.floor(input.usageLimit)),
      expires_at: input.expires || null, description: clampStr(input.description, 120) };
    const supabase = await createClient();
    const { error } = input.id && isUuid(input.id) ? await supabase.from("coupons").update(row).eq("id", input.id) : await supabase.from("coupons").insert(row);
    if (error) throw new Error(error.message);
    bustStore("/admin", "/cart", "/checkout"); return { ok: true };
  });
}
export async function setCouponStatus(id: string, status: "active" | "paused"): Promise<Result> {
  return guarded(["admin"], async () => {
    const { error } = await (await createClient()).from("coupons").update({ status }).eq("id", id);
    if (error) throw new Error(error.message);
    bustStore("/admin"); return { ok: true };
  });
}

/* ================================================================== banners */
export async function saveBanner(input: { id?: string; title: string; subtitle: string; cta: string; href: string; placement?: string; starts: string; ends: string }): Promise<Result> {
  return guarded(["admin"], async () => {
    const title = clampStr(input.title, 80); if (!title) return { ok: false, error: "Headline is required." };
    const row = { title, subtitle: clampStr(input.subtitle, 160), cta: clampStr(input.cta, 30) || "Shop now", href: clampStr(input.href, 200) || "/shop", starts_on: input.starts || null, ends_on: input.ends || null };
    const supabase = await createClient();
    const { error } = input.id && isUuid(input.id) ? await supabase.from("banners").update(row).eq("id", input.id) : await supabase.from("banners").insert({ ...row, placement: input.placement ?? "home-hero" });
    if (error) throw new Error(error.message);
    bustStore("/admin", "/"); return { ok: true };
  });
}
export async function setBannerStatus(id: string, status: "live" | "draft"): Promise<Result> {
  return guarded(["admin"], async () => {
    const { error } = await (await createClient()).from("banners").update({ status }).eq("id", id);
    if (error) throw new Error(error.message);
    bustStore("/admin", "/"); return { ok: true };
  });
}

/* =============================================================== collections */
/** Create or update a collection and replace the set of products inside it. */
export async function saveCollection(input: { id?: string; name: string; story: string; photo: string; productIds: string[] }): Promise<Result<{ id: string }>> {
  return guarded(["admin"], async () => {
    const name = clampStr(input.name, 60); if (name.length < 2) return { ok: false, error: "Give the collection a name." };
    const supabase = await createClient();
    const fields = { name, story: clampStr(input.story, 200), photo_kind: clampStr(input.photo, 30) || "dress" };
    let id = input.id && isUuid(input.id) ? input.id : undefined;
    if (id) {
      const { error } = await supabase.from("collections").update(fields).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const base = slugify(name) || "collection";
      const { data: taken } = await supabase.from("collections").select("slug").like("slug", `${base}%`);
      const used = new Set((taken ?? []).map((r: { slug: string }) => r.slug));
      let slug = base; for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
      const { data: last } = await supabase.from("collections").select("sort").order("sort", { ascending: false }).limit(1);
      const { data, error } = await supabase.from("collections").insert({ ...fields, slug, sort: ((last?.[0] as { sort?: number } | undefined)?.sort ?? 0) + 1 }).select("id").single();
      if (error) throw new Error(error.message);
      id = (data as { id: string }).id;
    }
    const ids = [...new Set(input.productIds.filter(isUuid))].slice(0, 200);
    const { error: dErr } = await supabase.from("collection_products").delete().eq("collection_id", id);
    if (dErr) throw new Error(dErr.message);
    if (ids.length) {
      const { error: iErr } = await supabase.from("collection_products").insert(ids.map((product_id, i) => ({ collection_id: id, product_id, sort: i })));
      if (iErr) throw new Error(iErr.message);
    }
    bustStore("/admin", "/collections", "/");
    return { ok: true, id: id! };
  });
}
export async function removeCollection(id: string): Promise<Result> {
  return guarded(["admin"], async () => {
    if (!isUuid(id)) return { ok: false, error: "Collection not found." };
    const { error } = await (await createClient()).from("collections").delete().eq("id", id);
    if (error) throw new Error(error.message);
    bustStore("/admin", "/collections", "/");
    return { ok: true };
  });
}

/* ============================================================ moderation etc */
export async function moderateReview(id: string, action: "publish" | "remove"): Promise<Result> {
  return guarded(["admin"], async () => {
    const supabase = await createClient();
    const { error } = action === "publish" ? await supabase.from("reviews").update({ status: "published" }).eq("id", id) : await supabase.from("reviews").delete().eq("id", id);
    if (error) throw new Error(error.message);
    bustStore("/admin", "/product"); return { ok: true };
  });
}
/** Sellers reply publicly; verified here because the reply column can't be opened to direct writes. */
export async function replyToReview(reviewId: string, reply: string): Promise<Result> {
  return guarded(["seller"], async (actor) => {
    const text = clampStr(reply, 500); if (!text) return { ok: false, error: "Write a reply first." };
    const supabase = await createClient();
    const { data } = await supabase.from("reviews").select("id, products!inner(seller_id, sellers!inner(owner_id))").eq("id", reviewId).maybeSingle();
    const owner = (data as { products?: { sellers?: { owner_id: string } } } | null)?.products?.sellers?.owner_id;
    if (owner !== actor.id) return { ok: false, error: "You can only reply to reviews of your own products." };
    const { error } = await createAdminClient().from("reviews").update({ seller_reply: text }).eq("id", reviewId);
    if (error) throw new Error(error.message);
    bustStore("/seller", "/product"); return { ok: true };
  });
}

export async function setCustomerBlocked(userId: string, blocked: boolean): Promise<Result> {
  return guarded(["admin"], async () => {
    const { error } = await (await createClient()).from("profiles").update({ status: blocked ? "blocked" : "active" }).eq("id", userId);
    if (error) throw new Error(error.message);
    bust("/admin"); return { ok: true };
  });
}

export async function setSellerStatus(sellerId: string, status: "active" | "suspended" | "rejected"): Promise<Result> {
  return guarded(["admin"], async () => {
    const supabase = await createClient();
    const patch: Record<string, string> = { status };
    if (status === "active") patch.kyc = "verified";
    const { data, error } = await supabase.from("sellers").update(patch).eq("id", sellerId).select("owner_id, name, owner_name, email").single();
    if (error) throw new Error(error.message);
    const s = data as { owner_id: string | null; name: string; owner_name: string; email: string };
    if (s.email) void notifySellerDecision({ store: s.name, owner: s.owner_name, email: s.email, status });
    if (s.owner_id) await createAdminClient().from("notifications").insert({ user_id: s.owner_id, audience: "seller", kind: "seller",
      title: status === "active" ? "Your store is approved 🎉" : `Your store was ${status}`, body: status === "active" ? "You can now list products." : "Contact support for details." });
    bustStore("/admin", "/seller"); return { ok: true };
  });
}
/** Admin: choose what this seller may do in their dashboard. */
export async function setSellerPermissions(sellerId: string, perms: SellerPermissions): Promise<Result> {
  return guarded(["admin"], async () => {
    if (!isUuid(sellerId)) return { ok: false, error: "Seller not found." };
    const clean = mergePermissions(perms);
    const { error } = await (await createClient()).from("sellers").update({ permissions: clean }).eq("id", sellerId);
    if (error) return { ok: false, error: /permissions/.test(error.message) ? "Run the latest database migration (…0008_seller_permissions.sql) first." : error.message };
    bust("/admin", "/seller"); return { ok: true };
  });
}
export async function setSellerCommission(sellerId: string, pct: number): Promise<Result> {
  return guarded(["admin"], async () => {
    if (!(pct >= 0 && pct <= 40)) return { ok: false, error: "Enter a rate between 0 and 40%." };
    const { error } = await (await createClient()).from("sellers").update({ commission_pct: pct }).eq("id", sellerId);
    if (error) throw new Error(error.message);
    bust("/admin"); return { ok: true };
  });
}

export async function generatePayouts(start: string, end: string): Promise<Result<{ created: number }>> {
  return guarded(["admin"], async () => {
    const { data, error } = await (await createClient()).rpc("generate_payouts", { p_start: start, p_end: end });
    if (error) throw new Error(error.message);
    bust("/admin"); return { ok: true, created: Number(data ?? 0) };
  });
}
export async function setPayoutStatus(id: string, status: "scheduled" | "processing" | "paid" | "on_hold"): Promise<Result<{ utr?: string }>> {
  return guarded(["admin"], async () => {
    const utr = status === "paid" ? `MANA${Date.now().toString(36).toUpperCase()}` : undefined;   // replace with the bank's UTR once payouts are automated
    const { error } = await (await createClient()).from("payouts").update({ status, ...(utr ? { utr, paid_at: new Date().toISOString() } : {}) }).eq("id", id);
    if (error) throw new Error(error.message);
    bust("/admin", "/seller"); return { ok: true, utr };
  });
}

export async function saveSetting(key: "shipping" | "payments" | "commission" | "business" | "dealbox" | "promo" | "maintenance", value: Record<string, unknown>): Promise<Result> {
  return guarded(["admin"], async () => {
    if (key === "dealbox") value = normalizeDealBox(value as never) as unknown as Record<string, unknown>;
    if (key === "maintenance") value = normalizeMaintenance(value) as unknown as Record<string, unknown>;   // switch + texts only
    if (key === "promo") value = normalizePromo(value) as unknown as Record<string, unknown>;   // trim, clamp, safe link only
    if (key === "shipping") value = normalizeShipping(value) as unknown as Record<string, unknown>;   // clean names, clamp fees, drop duplicates
    const { error } = await (await createClient()).from("settings").upsert({ key, value }, { onConflict: "key" });
    if (error) throw new Error(error.message);
    // /account/* also reads the dealbox config (deal-box page + dashboard chip).
    bustStore("/admin", "/cart", "/checkout", "/", "/account", "/account/deal-box", "/product"); return { ok: true };
  });
}
export async function markNotificationsRead(): Promise<Result> {
  return guarded(["admin", "seller", "customer"], async (actor) => {
    const supabase = await createClient();
    await supabase.from("notifications").update({ read: true }).eq("user_id", actor.id);
    if (actor.role === "admin") await supabase.from("notifications").update({ read: true }).eq("audience", "admin");
    bust("/admin", "/seller"); return { ok: true };
  });
}

/* ============================================================= seller portal */
export async function saveStoreProfile(input: { name: string; blurb: string; phone: string; email: string; pickupAddress: string; holidayMode?: boolean; logoUrl?: string; bannerUrl?: string }): Promise<Result> {
  return guarded(["seller"], async (actor) => {
    if (clampStr(input.name, 60).length < 2) return { ok: false, error: "Store name is required." };
    if (!normalizeEmail(input.email)) return { ok: false, error: "Enter a valid contact email." };
    const patch: Record<string, unknown> = { name: clampStr(input.name, 60), blurb: clampStr(input.blurb, 300), phone: clampStr(input.phone, 20) || null,
      email: normalizeEmail(input.email), pickup_address: clampStr(input.pickupAddress, 300) || null };
    if (input.holidayMode !== undefined) patch.holiday_mode = input.holidayMode;
    if (input.logoUrl) patch.logo_url = input.logoUrl;
    if (input.bannerUrl) patch.banner_url = input.bannerUrl;
    const { error } = await (await createClient()).from("sellers").update(patch).eq("owner_id", actor.id);
    if (error) throw new Error(error.message);
    bustStore("/seller"); return { ok: true };
  });
}
export async function recordKycDocument(docType: "pan" | "gst" | "cancelled_cheque" | "address_proof", filePath: string): Promise<Result> {
  return guarded(["seller"], async (actor) => {
    const { data: s } = await (await createClient()).from("sellers").select("id").eq("owner_id", actor.id).maybeSingle();
    if (!s) return { ok: false, error: "Seller account not found." };
    const sid = (s as { id: string }).id;
    if (!filePath.startsWith(`${sid}/`)) return { ok: false, error: "Invalid file." };      // path must sit in the seller's own folder
    const { error } = await createAdminClient().from("seller_documents").insert({ seller_id: sid, doc_type: docType, file_path: filePath });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
}
export async function savePromotion(input: { id?: string; name: string; percent: number; scope: string; endsOn?: string }): Promise<Result<{ id: string }>> {
  return guarded(["seller"], async (actor) => {
    if (clampStr(input.name, 60).length < 3) return { ok: false, error: "Give your promotion a name." };
    if (!(input.percent >= 5 && input.percent <= 70)) return { ok: false, error: "Choose between 5% and 70%." };
    const supabase = await createClient();
    const me = await mySeller(supabase, actor.id);
    if (!me) return { ok: false, error: "Seller account not found." };
    if (me.status !== "active") return { ok: false, error: "Your store isn’t active." };
    if (!me.perms.run_promotions) return DENIED("Promotions");
    const s = { id: me.id };
    const row = { seller_id: (s as { id: string }).id, name: clampStr(input.name, 60), percent: Math.round(input.percent), scope: { all: input.scope === "all", label: input.scope }, ends_on: input.endsOn || null };
    const q = input.id && isUuid(input.id) ? supabase.from("promotions").update(row).eq("id", input.id).select("id").single() : supabase.from("promotions").insert(row).select("id").single();
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    bust("/seller"); return { ok: true, id: (data as { id: string }).id };
  });
}
export async function setPromotionActive(id: string, active: boolean): Promise<Result> {
  return guarded(["seller"], async (actor) => {
    const me = await mySeller(await createClient(), actor.id);
    if (!me || !me.perms.run_promotions) return DENIED("Promotions");
    const { error } = await (await createClient()).from("promotions").update({ active }).eq("id", id);
    if (error) throw new Error(error.message);
    bust("/seller"); return { ok: true };
  });
}
export async function createSupportTicket(input: { topic: string; message: string; orderNumber?: string }): Promise<Result<{ id: string }>> {
  return guarded(["seller", "customer"], async (actor) => {
    const msg = clampStr(input.message, 2000); if (!input.topic || msg.length < 10) return { ok: false, error: "Pick a topic and add a few details." };
    const supabase = await createClient();
    const { data: s } = actor.role === "seller" ? await supabase.from("sellers").select("id").eq("owner_id", actor.id).maybeSingle() : { data: null };
    const { data, error } = await supabase.from("support_tickets").insert({ user_id: actor.id, seller_id: (s as { id: string } | null)?.id ?? null, topic: clampStr(input.topic, 80), message: msg, order_number: clampStr(input.orderNumber, 20) || null }).select("id").single();
    if (error) throw new Error(error.message);
    return { ok: true, id: (data as { id: string }).id };
  });
}

/* ===================================================== seller registration */
/** Creates the seller's login (role is set server-side) + a PENDING store. An admin approves it before anything can be listed. */
export async function registerSeller(input: {
  store: string; owner: string; phone: string; email: string; password: string; city: string; categories: string[];
  pan: string; gstin?: string; ifsc: string; account: string; about: string; pickup: string;
}): Promise<Result<{ redirectTo: string }>> {
  if (!live()) return demoResult() as Result<{ redirectTo: string }>;
  try {
    const email = normalizeEmail(input.email), phone = normalizePhone(input.phone);
    const fe: string[] = [];
    if (!email) fe.push("a valid email"); if (!phone) fe.push("a valid mobile number"); if (nameError(input.owner)) fe.push("the owner’s name");
    if (clampStr(input.store, 60).length < 2) fe.push("a store name");
    const pw = passwordError(input.password); if (pw) return { ok: false, error: `Password: ${pw}` };
    if (fe.length) return { ok: false, error: `Please provide ${fe.join(", ")}.` };

    const ipKey = `seller-register:${(await clientIp()) ?? "unknown"}`;
    if ((await lockoutStatus(ipKey, 5, 60)).locked) return { ok: false, error: "Too many attempts. Please try again later." };
    await recordAttempt(ipKey, false);

    const admin = createAdminClient();
    const [{ data: byEmail }, { data: byStore }] = await Promise.all([
      admin.from("profiles").select("id").eq("email", email!).maybeSingle(),
      admin.from("sellers").select("id").eq("slug", slugify(input.store)).maybeSingle(),
    ]);
    if (byEmail) return { ok: false, error: "This email is already registered. Try signing in." };
    if (byStore) return { ok: false, error: "A store with that name already exists. Choose another name." };

    const { data: created, error } = await admin.auth.admin.createUser({
      email: email!, password: input.password, email_confirm: true,
      user_metadata: { full_name: input.owner.trim() }, app_metadata: { provisioned_by: "mana-server", role: "seller" },
    });
    if (error || !created.user) {
      console.error("[seller register] could not create the account:", error?.message, error?.status ?? "");
      return { ok: false, error: signUpErrorMessage(error) };
    }

    const { error: sErr } = await admin.from("sellers").insert({
      owner_id: created.user.id, slug: slugify(input.store), name: clampStr(input.store, 60), owner_name: clampStr(input.owner, 80), email, phone, city: clampStr(input.city, 60),
      pan: /^[A-Z]{5}\d{4}[A-Z]$/.test(input.pan) ? input.pan : null, gstin: input.gstin && /^\d{2}[A-Z]{5}\d{4}[A-Z]\dZ[0-9A-Z]$/.test(input.gstin) ? input.gstin : null,
      bank_ifsc: /^[A-Z]{4}0[A-Z0-9]{6}$/.test(input.ifsc) ? input.ifsc : null, bank_account_last4: input.account.slice(-4), blurb: clampStr(input.about, 300), pickup_address: clampStr(input.pickup, 300),
    });
    if (sErr) { await admin.auth.admin.deleteUser(created.user.id); throw new Error(sErr.message); }
    await admin.from("notifications").insert({ audience: "admin", kind: "seller", title: "New seller application", body: `${input.store} (${input.city}) is waiting for review.` });
    void notifySellerApplied({ store: clampStr(input.store, 60), owner: clampStr(input.owner, 80), email: email!, city: clampStr(input.city, 60) });

    const { error: inErr } = await (await createClient()).auth.signInWithPassword({ email: email!, password: input.password });
    return { ok: true, redirectTo: inErr ? "/seller/login" : "/seller" };
  } catch (e) { return fail(e) as Result<{ redirectTo: string }>; }
}
