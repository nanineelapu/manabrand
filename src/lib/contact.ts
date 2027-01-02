/**
 * The two phone numbers shown everywhere on the site (footer, contact page, emails, invoices, seller page, maintenance page …). One place to change them.
 *  - OWNER: a direct CALL (tel: link).
 *  - MANAGER ("Operator & Management"): WhatsApp ONLY — the site never offers a phone call to this number, shoppers message it directly.
 * `wa` is the number as WhatsApp wants it (country code + digits, no + or spaces).
 * Single "chat with us" buttons (the floating WhatsApp button, "ask about my order") open the MANAGER's WhatsApp.
 */
export const OWNER = { label: "Owner", display: "+91 831 765 8309", tel: "+918317658309", wa: "918317658309", kind: "call" as const };
export const MANAGER = { label: "Operator & Management", display: "+91 95733 81863", tel: "+919573381863", wa: "919573381863", kind: "whatsapp" as const };

/** Where tapping a number goes: a phone call for the owner, a WhatsApp chat for the operator & management number. */
export const contactHref = (c: typeof OWNER | typeof MANAGER, text = "Hi ManaBrand! I have a question.") =>
  c.kind === "call" ? `tel:${c.tel}` : `https://wa.me/${c.wa}?text=${encodeURIComponent(text)}`;
export const contactAction = (c: typeof OWNER | typeof MANAGER) => (c.kind === "call" ? "Call" : "WhatsApp");
/** For sentences: "call +91 831 765 8309 (Owner) or WhatsApp +91 95733 81863 (Operator & Management)". */
export const CONTACT_SENTENCE = `call ${OWNER.display} (${OWNER.label}) or WhatsApp ${MANAGER.display} (${MANAGER.label})`;
