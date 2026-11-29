import "server-only";
import type { Mail } from "./templates";

/**
 * Sends email through Resend (https://resend.com). Needs two env vars:
 *   RESEND_API_KEY   — an API key ("Sending access") from the Resend dashboard
 *   EMAIL_FROM       — e.g. ManaBrand <care@manabrand.co.in>  (the domain must be verified in Resend)
 * Optional: SUPPORT_EMAIL — the inbox that receives contact-form messages (defaults to care@manabrand.co.in).
 * Without a key, mail is only logged to the server console (so local development never sends anything).
 * Never throws: a failed email must not break an order or a sign-up.
 */
/** Splits a comma-separated env value into clean addresses; drops empties. */
const emails = (raw?: string) => (raw?.split(",").map((e) => e.trim()).filter(Boolean)) ?? [];

/** Inbox that receives contact-form messages. Takes one or many addresses (comma-separated). */
export const SUPPORT_EMAIL = () => {
  const list = emails(process.env.SUPPORT_EMAIL);
  return list.length ? list : ["care@manabrand.co.in"];
};
/** Where "order placed" and "order status" emails are CC'd on top of the shopper. Comma-separated addresses. Returns [] if unset. */
export const ADMIN_ORDER_EMAILS = () => emails(process.env.ADMIN_ORDER_EMAIL);
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY?.trim());

export async function sendEmail(o: { to: string | string[]; replyTo?: string } & Mail): Promise<{ ok: boolean; dev?: boolean }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) {
    console.info(`[email:dev] to=${[o.to].flat().join(",")} subject="${o.subject}"`);
    return { ok: true, dev: true };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM?.trim() || "ManaBrand <care@manabrand.co.in>", to: o.to, subject: o.subject, html: o.html, text: o.text,
        ...(o.replyTo ? { reply_to: o.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error(`[email] Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return { ok: res.ok };
  } catch (e) {
    console.error("[email] send failed:", e instanceof Error ? e.message : e);
    return { ok: false };
  }
}
