import type { Order } from "@/types";

/** What the Payment column / panel says. For cash on delivery the status is about the CASH: "To collect" until it is handed over, then "Cash collected". */
export const METHOD_LABEL: Record<Order["payment"]["method"], string> = { upi: "UPI", card: "Card", cod: "Cash on delivery", netbanking: "Net banking", wallet: "Wallet" };

export function codState(o: Pick<Order, "status" | "payment">): { label: string; tone: "success" | "warning" | "neutral" } | null {
  if (o.payment.method !== "cod") return null;
  if (o.payment.status === "paid") return { label: "Cash collected", tone: "success" };
  if (o.status === "cancelled") return { label: "Cancelled", tone: "neutral" };
  return { label: "To collect", tone: "warning" };
}
