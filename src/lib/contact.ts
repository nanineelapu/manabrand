/**
 * The two phone / WhatsApp numbers shown everywhere on the site (footer, contact page, emails, invoices, seller page, maintenance page …).
 * One place to change them. `wa` is the number as WhatsApp wants it (country code + digits, no + or spaces).
 * Single "chat with us" buttons (the floating WhatsApp button, "ask about my order") open the MANAGER number, because customer management handles day-to-day questions.
 */
export const OWNER = { label: "Owner", display: "+91 831 765 8309", tel: "+918317658309", wa: "918317658309" } as const;
export const MANAGER = { label: "Customer management", display: "+91 95733 81863", tel: "+919573381863", wa: "919573381863" } as const;
export const BOTH_NUMBERS = `${OWNER.display} or ${MANAGER.display}`;
