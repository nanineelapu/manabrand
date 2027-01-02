/**
 * Every email ManaBrand sends. Pure functions (no server-only imports) so they can be previewed and tested anywhere.
 * Rules: never put a PIN or password in an email. Inline styles + tables only (email clients ignore the rest).
 */
export interface Mail { subject: string; html: string; text: string }

// Bold, easy-to-read look: dark secondary text (never light grey), firm divider lines.
const BRAND = { pink: "#e0247a", ink: "#0b0b0d", muted: "#3f3f48", line: "#cfcfd8", bg: "#f2f2f5" };
const SUPPORT = { email: "care@manabrand.co.in", contact: "call +91 831 765 8309 (Owner) or WhatsApp +91 95733 81863 (Operator &amp; Management)", hours: "Mon–Sat, 9am–8pm" };

/** Escape anything a customer typed before it goes into HTML. */
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const inr = (n: number) => `₹${new Intl.NumberFormat("en-IN").format(Math.round(n))}`;
const strip = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<br\s*\/?>|<\/p>|<\/tr>|<\/h\d>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 4px"><tr><td style="background:${BRAND.pink};border-radius:10px"><a href="${esc(href)}" style="display:inline-block;padding:15px 34px;color:#fff;font-weight:800;font-size:16px;letter-spacing:0.2px;text-decoration:none">${esc(label)}</a></td></tr></table>`;

/** The shared shell: black header, white card, small footer. `preheader` is the grey preview text in the inbox list. */
function layout(o: { title: string; preheader: string; body: string; siteUrl: string; reason?: string }): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:${BRAND.bg};font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${BRAND.ink}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.bg};padding:24px 12px"><tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
    <tr><td style="background:${BRAND.ink};border-radius:16px 16px 0 0;padding:16px 28px">
      <a href="${esc(o.siteUrl)}" style="text-decoration:none"><img src="${esc(o.siteUrl)}/email-logo.png" width="56" height="70" alt="ManaBrand" style="display:block;border:0;outline:none;width:56px;height:70px;font-size:22px;font-weight:900;color:#ffffff"></a>
    </td></tr>
    <tr><td style="background:#fff;padding:32px 28px;border-radius:0 0 16px 16px;font-size:16px;font-weight:500;line-height:1.65">${o.body}</td></tr>
    <tr><td style="padding:20px 8px;font-size:13px;font-weight:600;line-height:1.65;color:${BRAND.muted};font-weight:600;text-align:center">
      Questions? Write to <a href="mailto:${SUPPORT.email}" style="color:${BRAND.muted};font-weight:600">${SUPPORT.email}</a> or ${SUPPORT.contact} (${SUPPORT.hours}).<br>
      ManaBrand · Ichapuram, Srikakulam, Andhra Pradesh 532312<br>
      ${o.reason ? esc(o.reason) + "<br>" : ""}We will never ask for your PIN or password by email.
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

/** "Hi Nani, " + a sentence that starts with a capital → "Hi Nani, your order…". */
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const mail = (subject: string, html: string): Mail => ({ subject, html, text: strip(html) });
const h = (t: string) => `<h1 style="margin:0 0 14px;font-size:26px;font-weight:900;letter-spacing:-0.4px;line-height:1.25;color:${BRAND.ink}">${t}</h1>`;
const p = (t: string) => `<p style="margin:0 0 14px;font-weight:500;color:${BRAND.ink}">${t}</p>`;

/* ------------------------------------------------------------------ customers */
export const welcomeEmail = (name: string, siteUrl: string): Mail => mail("Welcome to ManaBrand", layout({
  title: "Welcome to ManaBrand", preheader: "Your account is ready — start shopping local fashion.", siteUrl,
  body: h(`Welcome, ${esc(name.split(" ")[0])} 👋`) + p("Your ManaBrand account is ready. Sign in any time with your <b>mobile number and 4-digit PIN</b>.") +
    p("Order updates and receipts will come to this email address.") +
    `<div style="margin:6px 0 14px;padding:14px 16px;border:2px dashed ${BRAND.pink};border-radius:12px;text-align:center"><div style="font-size:13px;color:${BRAND.muted};font-weight:600">A welcome gift is waiting in your wallet</div><div style="font-size:26px;font-weight:900;color:${BRAND.pink}">₹500</div><div style="font-size:13px;color:${BRAND.muted};font-weight:600">Applied automatically on orders above ₹999 at checkout.</div></div>` +
    button(`${siteUrl}/shop`, "Start shopping"),
}));

export interface OrderMail {
  name: string; number: string; total: number; paymentMethod: string; siteUrl: string;
  items: { name: string; qty: number; price: number; size?: string; color?: string }[];
  address?: { name?: string; line1?: string; line2?: string; city?: string; state?: string; pincode?: string; phone?: string };
  subtotal?: number; shipping?: number; discount?: number; wallet?: number;
}
const PAY: Record<string, string> = { cod: "Cash on delivery", upi: "UPI", card: "Card", netbanking: "Net banking", wallet: "Wallet" };

export const orderConfirmedEmail = (o: OrderMail): Mail => {
  const rows = o.items.map((i) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${BRAND.line}"><b>${esc(i.name)}</b><br><span style="color:${BRAND.muted};font-weight:600;font-size:13px">${[i.color, i.size && `Size ${i.size}`, `Qty ${i.qty}`].filter(Boolean).map(esc).join(" · ")}</span></td><td align="right" style="padding:10px 0;border-bottom:1px solid ${BRAND.line};white-space:nowrap">${inr(i.price * i.qty)}</td></tr>`).join("");
  const line = (l: string, v: string, bold = false) => `<tr><td style="padding:3px 0;${bold ? "font-weight:800;font-size:16px" : "font-weight:600;color:" + BRAND.muted}">${l}</td><td align="right" style="padding:3px 0;${bold ? "font-weight:800;font-size:16px" : ""}">${v}</td></tr>`;
  const a = o.address;
  const addr = a ? [a.name, a.line1, a.line2, [a.city, a.state].filter(Boolean).join(", "), a.pincode, a.phone && `Phone: ${a.phone}`].filter(Boolean).map(esc).join("<br>") : "";
  return mail(`Order ${o.number} confirmed`, layout({
    title: `Order ${o.number} confirmed`, preheader: `Thanks ${o.name.split(" ")[0]} — your order ${o.number} is placed. Delivery within 24 hours.`, siteUrl: o.siteUrl,
    reason: "You are receiving this because you placed an order on ManaBrand.",
    body: h("Thank you — your order is placed ✅") + p(`Hi ${esc(o.name.split(" ")[0])}, we have received order <b>${esc(o.number)}</b>. It will be delivered within <b>24 hours</b>.`) +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 10px">${rows}</table>` +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:14px">${o.subtotal != null ? line("Items", inr(o.subtotal)) : ""}${o.discount ? line("Discount", "− " + inr(o.discount)) : ""}${o.shipping != null ? line("Delivery", o.shipping ? inr(o.shipping) : "Free") : ""}${o.wallet ? line("Wallet credit", "− " + inr(o.wallet)) : ""}${line("Total", inr(o.total), true)}</table>` +
      p(`<b>Payment:</b> ${esc(PAY[o.paymentMethod] ?? o.paymentMethod)}${o.paymentMethod === "cod" ? " — please keep " + inr(o.total) + " ready at delivery." : ""}`) +
      (addr ? p(`<b>Delivering to</b><br>${addr}`) : "") + button(`${o.siteUrl}/account/orders`, "Track your order"),
  }));
};

/** The online payment didn't go through (window closed, declined, or never finished). The order was NOT placed — this is not an "order cancelled" mail. */
export const paymentNotCompletedEmail = (o: { name: string; number: string; total: number; siteUrl: string }): Mail => mail(`Payment not completed for ${o.number}`, layout({
  title: "Payment not completed", preheader: `Your payment for ${o.number} didn’t go through — your bag is saved.`, siteUrl: o.siteUrl,
  reason: "You are receiving this because a payment was started on ManaBrand.",
  body: h("Your payment didn’t go through") +
    p(`Hi ${esc(o.name.split(" ")[0])}, the payment of <b>${inr(o.total)}</b> for <b>${esc(o.number)}</b> was not completed, so we have <b>not placed</b> this order.`) +
    p("Your items are still saved in your bag — you can try again whenever you’re ready.") +
    p(`<span style="color:${BRAND.muted};font-weight:600;font-size:13px">If any amount was deducted from your account, it is reversed automatically by your bank, usually within 5–7 working days. You do not need to do anything.</span>`) +
    button(`${o.siteUrl}/cart`, "Try again"),
}));

const STATUS_COPY: Record<string, { subject: string; head: string; body: string }> = {
  shipped: { subject: "is on its way", head: "Your order is on its way 🚚", body: "Your order is on its way with the ManaBrand delivery team." },
  out_for_delivery: { subject: "is out for delivery", head: "Out for delivery today 📦", body: "Your order will reach you today. Please keep your phone nearby." },
  delivered: { subject: "was delivered", head: "Delivered — enjoy! 🎉", body: "Your order has been delivered. We hope you love it." },
  cancelled: { subject: "was cancelled", head: "Your order was cancelled", body: "Your order has been cancelled. Any wallet credit used has been restored to your wallet." },
  returned: { subject: "was returned", head: "Return received", body: "We have received your returned order." },
};
/** Statuses that are worth an email (the quiet in-between steps — confirmed, packed — are not). */
export const EMAIL_STATUSES = Object.keys(STATUS_COPY);

export const orderStatusEmail = (o: { name: string; number: string; status: string; awb?: string | null; courier?: string | null; siteUrl: string }): Mail | null => {
  const c = STATUS_COPY[o.status]; if (!c) return null;
  const track = o.awb ? p(`Delivered by <b>${esc(o.courier ?? "ManaBrand Delivery")}</b> · tracking no. <b>${esc(o.awb)}</b>`) : "";
  return mail(`Order ${o.number} ${c.subject}`, layout({
    title: `Order ${o.number} ${c.subject}`, preheader: `Order ${o.number} ${c.subject}.`, siteUrl: o.siteUrl,
    reason: "You are receiving this because of an order on ManaBrand.",
    body: h(c.head) + p(`Hi ${esc(o.name.split(" ")[0])}, ${lower(c.body)}`) + p(`Order number: <b>${esc(o.number)}</b>`) + track + button(`${o.siteUrl}/account/orders`, "View order"),
  }));
};

const RETURN_COPY: Record<string, string> = {
  approved: "Your exchange request has been approved. We will arrange the pickup shortly.",
  picked_up: "We have picked up your item. Your replacement is on its way.",
  refunded: "Your exchange is complete. Thank you for shopping with ManaBrand.",
  rejected: "We could not approve this exchange request. Write to us if you would like us to look at it again.",
};
export const returnUpdateEmail = (o: { name: string; number: string; status: string; siteUrl: string }): Mail | null => {
  const t = RETURN_COPY[o.status]; if (!t) return null;
  return mail(`Update on your exchange for order ${o.number}`, layout({
    title: "Exchange update", preheader: t, siteUrl: o.siteUrl, reason: "You are receiving this because you asked for an exchange on ManaBrand.",
    body: h("An update on your exchange") + p(`Hi ${esc(o.name.split(" ")[0])}, ${lower(t)}`) + p(`Order number: <b>${esc(o.number)}</b>`) + button(`${o.siteUrl}/account/orders`, "See your orders"),
  }));
};

export const newsletterWelcomeEmail = (siteUrl: string): Mail => mail("You’re in — 10% off your first order", layout({
  title: "Welcome to the ManaBrand list", preheader: "Use WELCOME10 for 10% off your first order.", siteUrl,
  reason: "You are receiving this because you joined the ManaBrand list.",
  body: h("You’re on the list 💌") + p("Thanks for joining. Here is your welcome offer:") +
    `<div style="margin:6px 0 14px;padding:16px;border:2px dashed ${BRAND.pink};border-radius:12px;text-align:center"><div style="font-size:13px;color:${BRAND.muted};font-weight:600">10% off your first order</div><div style="font-size:26px;font-weight:900;letter-spacing:3px;color:${BRAND.pink}">WELCOME10</div></div>` +
    p("We will only email you about new arrivals and the occasional offer.") + button(`${siteUrl}/shop`, "Shop now"),
}));

/* -------------------------------------------------------------------- contact */
export const contactAckEmail = (o: { name: string; topic: string; message: string; siteUrl: string }): Mail => mail("We got your message", layout({
  title: "We got your message", preheader: "Thanks for writing to ManaBrand — we reply within 24 hours.", siteUrl: o.siteUrl,
  reason: "You are receiving this because you contacted ManaBrand.",
  body: h("Thanks for writing to us") + p(`Hi ${esc(o.name.split(" ")[0])}, we have your message and will reply within <b>24 hours</b> (${SUPPORT.hours}).`) +
    `<div style="margin:6px 0 14px;padding:14px 16px;background:${BRAND.bg};border-radius:10px;font-size:14px"><b>${esc(o.topic)}</b><br>${esc(o.message).replace(/\n/g, "<br>")}</div>` +
    p("For anything urgent, " + SUPPORT.contact + "."),
}));

/** To the ManaBrand inbox. Send with reply_to = the customer so "Reply" just works. */
export const contactInboxEmail = (o: { name: string; email: string; phone?: string; order?: string; topic: string; message: string; siteUrl: string }): Mail => mail(`[Contact] ${o.topic} — ${o.name}`, layout({
  title: "New contact message", preheader: `${o.name}: ${o.message.slice(0, 80)}`, siteUrl: o.siteUrl,
  body: h("New message from the contact form") +
    p(`<b>${esc(o.name)}</b> &lt;${esc(o.email)}&gt;${o.phone ? `<br>Phone: ${esc(o.phone)}` : ""}${o.order ? `<br>Order: ${esc(o.order)}` : ""}<br>Topic: ${esc(o.topic)}`) +
    `<div style="padding:14px 16px;background:${BRAND.bg};border-radius:10px">${esc(o.message).replace(/\n/g, "<br>")}</div>` +
    p(`<span style="color:${BRAND.muted};font-weight:600;font-size:13px">Press Reply to answer ${esc(o.name)} directly.</span>`),
}));

/** A personal message written by the ManaBrand team in the admin panel. */
export const adminMessageEmail = (o: { name: string; subject: string; message: string; siteUrl: string }): Mail => mail(o.subject, layout({
  title: o.subject, preheader: o.message.slice(0, 90), siteUrl: o.siteUrl, reason: "You are receiving this message from the ManaBrand team.",
  body: p(`Hi ${esc(o.name.split(" ")[0])},`) + `<div style="margin:0 0 14px">${esc(o.message).replace(/\n/g, "<br>")}</div>` + p("Warm regards,<br>Team ManaBrand"),
}));

export const backInStockEmail = (o: { name: string; size?: string; color?: string; slug: string; siteUrl: string }): Mail => mail(`Back in stock: ${o.name}`, layout({
  title: "Back in stock", preheader: `${o.name}${o.color || o.size ? ` (${[o.color, o.size].filter(Boolean).join(", ")})` : ""} is available again.`, siteUrl: o.siteUrl,
  reason: "You asked us to email you when this came back in stock.",
  body: h("It’s back! 🎉") + p(`<b>${esc(o.name)}</b>${o.color ? ` in <b>${esc(o.color)}</b>` : ""}${o.size ? ` in size <b>${esc(o.size)}</b>` : ""} is available again. Popular pieces go fast, so grab yours while it lasts.`) +
    button(`${o.siteUrl}/product/${o.slug}`, "Shop now"),
}));

export const abandonedCartEmail = (o: { name: string; items: { name: string; price: number }[]; siteUrl: string }): Mail => {
  const rows = o.items.slice(0, 4).map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid ${BRAND.line}">${esc(i.name)}</td><td align="right" style="padding:8px 0;border-bottom:1px solid ${BRAND.line};white-space:nowrap">${inr(i.price)}</td></tr>`).join("");
  return mail("You left something in your bag", layout({
    title: "Your bag is waiting", preheader: "Your picks are still in your bag.", siteUrl: o.siteUrl,
    reason: "You are receiving this because you have items in your ManaBrand bag. You can turn offers off in your account.",
    body: h("Still thinking it over?") + p(`Hi ${esc(o.name.split(" ")[0])}, you left these in your bag:`) +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 12px">${rows}</table>` +
      (o.items.length > 4 ? p(`…and ${o.items.length - 4} more.`) : "") + p("Delivery within 24 hours, and cash on delivery is available.") + button(`${o.siteUrl}/cart`, "Return to your bag"),
  }));
};

/* -------------------------------------------------------------------- sellers */
export const sellerAppliedEmail = (o: { store: string; owner: string; siteUrl: string }): Mail => mail("We received your seller application", layout({
  title: "Seller application received", preheader: `${o.store} is waiting for review.`, siteUrl: o.siteUrl,
  reason: "You are receiving this because you applied to sell on ManaBrand.",
  body: h("Application received 🙌") + p(`Hi ${esc(o.owner.split(" ")[0])}, thanks for applying to sell <b>${esc(o.store)}</b> on ManaBrand. Our team reviews every application, usually within 2 working days.`) +
    p("You can sign in to your seller dashboard in the meantime — you will be able to add products as soon as you are approved.") + button(`${o.siteUrl}/seller/login`, "Open seller dashboard"),
}));
export const sellerAppliedAdminEmail = (o: { store: string; owner: string; city: string; siteUrl: string }): Mail => mail(`New seller application: ${o.store}`, layout({
  title: "New seller application", preheader: `${o.store} (${o.city})`, siteUrl: o.siteUrl,
  body: h("New seller application") + p(`<b>${esc(o.store)}</b> — ${esc(o.owner)}, ${esc(o.city)}`) + button(`${o.siteUrl}/admin/sellers`, "Review in admin"),
}));
export const sellerDecisionEmail = (o: { store: string; owner: string; status: "active" | "suspended" | "rejected"; siteUrl: string }): Mail => {
  const ok = o.status === "active";
  return mail(ok ? `${o.store} is approved on ManaBrand` : `Update on your ManaBrand store`, layout({
    title: ok ? "Store approved" : "Store update", preheader: ok ? "You can now list products." : "Please contact support for details.", siteUrl: o.siteUrl,
    reason: "You are receiving this because you are a ManaBrand seller.",
    body: ok ? h("Your store is approved 🎉") + p(`Hi ${esc(o.owner.split(" ")[0])}, <b>${esc(o.store)}</b> is now live on ManaBrand. You can start listing products.`) + button(`${o.siteUrl}/seller/products/new`, "Add your first product")
             : h("An update on your store") + p(`Hi ${esc(o.owner.split(" ")[0])}, your store <b>${esc(o.store)}</b> has been marked as <b>${esc(o.status)}</b>. Please write to us at ${SUPPORT.email} and we will explain.`),
  }));
};

/* ------------------------------------------------------- mana deal box pass */
/** Confirmation after a shopper pays for a Mana Deal Box pass. Uses the brand shell + a pink "pass card". */
export const dealBoxPassEmail = (o: { name: string; planLabel: string; amount: number; expiresAt: string; siteUrl: string }): Mail => {
  const until = new Date(o.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  return mail(`Mana Deal Box pass active · ${o.planLabel}`, layout({
    title: "Your Deal Box pass is active", preheader: `${o.planLabel} pass · active until ${until}.`, siteUrl: o.siteUrl,
    reason: "You are receiving this because you joined the Mana Deal Box.",
    body: h("Welcome to the Deal Box 👑") +
      p(`Hi ${esc(o.name.split(" ")[0])}, your Mana Deal Box pass is now active. Enjoy members-only deals, free delivery and early access to new drops.`) +
      `<div style="margin:6px 0 18px;padding:18px;border:2px solid ${BRAND.pink};border-radius:14px;background:linear-gradient(135deg,rgba(224,36,122,0.08),rgba(224,36,122,0.02))">
        <div style="font-size:12px;font-weight:700;letter-spacing:2px;color:${BRAND.pink};text-transform:uppercase">Your pass</div>
        <div style="margin-top:6px;font-size:24px;font-weight:900;color:${BRAND.ink}">${esc(o.planLabel)}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">
          <tr><td style="color:${BRAND.muted};font-weight:600;font-size:13px;padding:4px 0">Active until</td><td align="right" style="font-weight:700;padding:4px 0">${esc(until)}</td></tr>
          <tr><td style="color:${BRAND.muted};font-weight:600;font-size:13px;padding:4px 0">Paid</td><td align="right" style="font-weight:700;padding:4px 0">${inr(o.amount)}</td></tr>
        </table>
      </div>` +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 14px">
        <tr><td style="padding:6px 0;color:${BRAND.ink}">🎁  Daily members-only Deal Box</td></tr>
        <tr><td style="padding:6px 0;color:${BRAND.ink}">🚚  Free delivery on every order</td></tr>
      </table>` +
      button(`${o.siteUrl}/shop`, "Start shopping"),
  }));
};

/** Admin notification: a shopper bought a Deal Box pass. */
export const dealBoxPassAdminEmail = (o: { planLabel: string; amount: number; buyerEmail: string; buyerName: string; siteUrl: string }): Mail => mail(`[Deal Box] ${o.planLabel} · ${inr(o.amount)} · ${o.buyerEmail}`, layout({
  title: "New Deal Box pass sold", preheader: `${o.buyerName} · ${o.planLabel} · ${inr(o.amount)}`, siteUrl: o.siteUrl,
  body: h("A new Deal Box pass was sold") +
    p(`<b>${esc(o.buyerName)}</b> &lt;${esc(o.buyerEmail)}&gt; just paid <b>${inr(o.amount)}</b> for a <b>${esc(o.planLabel)}</b> pass.`) +
    button(`${o.siteUrl}/admin/customers`, "Open admin"),
}));

/* -------------------------------------------------------------------- referral */
export const referralRewardEmail = (o: { referrer: string; referredName: string; amount: number; siteUrl: string }): Mail => mail(`You earned ${inr(o.amount)} — a friend joined ManaBrand`, layout({
  title: "Referral reward credited", preheader: `${o.referredName} joined through your link — ${inr(o.amount)} is in your wallet.`, siteUrl: o.siteUrl,
  reason: "You are receiving this because a friend signed up with your ManaBrand referral link.",
  body: h("Your friend joined ManaBrand 🎉") +
    p(`Hi ${esc(o.referrer.split(" ")[0])}, <b>${esc(o.referredName.split(" ")[0])}</b> just signed up using your referral link — and <b style="color:${BRAND.pink}">${inr(o.amount)}</b> has been added to your ManaBrand wallet.`) +
    `<div style="margin:6px 0 14px;padding:14px 16px;border:2px dashed ${BRAND.pink};border-radius:12px;text-align:center"><div style="font-size:13px;color:${BRAND.muted};font-weight:600">Added to your wallet</div><div style="font-size:26px;font-weight:900;color:${BRAND.pink}">${inr(o.amount)}</div><div style="font-size:13px;color:${BRAND.muted};font-weight:600">Use it on any order of ₹999 or more.</div></div>` +
    p("Keep sharing your link — each friend who signs up puts another ₹50 in your wallet.") +
    button(`${o.siteUrl}/account/refer`, "Share your link"),
}));
