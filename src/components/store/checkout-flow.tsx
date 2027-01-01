"use client";

import { walletToUse } from "@/lib/wallet";
import { payWithRazorpay } from "@/lib/payments/client";
import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Banknote, Building2, Check, ChevronDown, CreditCard, Lock, MapPin, Plus, ShoppingBag, Smartphone, Trash2, Truck } from "lucide-react";
import { ProductImage } from "@/components/brand/product-image";
import { Stepper } from "@/components/shared/blocks";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/display";
import { Field, Input, QuantityStepper, Radio, Select } from "@/components/ui/form";
import { Sheet } from "@/components/ui/sheet";
import { stockIssue } from "@/lib/cart";
import { DELIVERY_PROMISE, areaOfAddress } from "@/lib/delivery";
import { variantName } from "@/lib/variant";
import { toast } from "@/lib/stores";
import { abandonPayment, placeOrder, saveAddress } from "@/lib/actions/store";
import { useMounted } from "@/lib/stores/hydrate";
import { cn, formatINR } from "@/lib/utils";
import type { Address } from "@/types";
import { AddressForm } from "./address-form";
import { useDelivery } from "./delivery-area";
import { BuyNowScope, useLinesSource } from "./checkout-lines";
import { startRouteProgress } from "@/components/ui/route-progress";
import { CouponBox, PriceBreakdown, useCartPricing } from "./price-breakdown";
import { useStoreData } from "./store-data";
import { WalletCard } from "./wallet-card";

type Pay = "upi" | "card" | "cod" | "netbanking";
/** 1 see what you are buying (coupon, wallet, price) · 2 where it goes · 3 how you pay */
const STEPS = ["Order summary", "Address & delivery", "Payment"];
const SUMMARY = 0, ADDRESS = 1, PAYMENT = 2;

/** Demo mode only (no database): a made-up order number. */
const demoOrderNumber = () => `MB-${10500 + Math.floor(Math.random() * 400)}`;

interface Props { addresses: Address[]; onlinePayments?: boolean; gateway?: boolean; walletBalance?: number }

/** `buyNow`: check out only the product the shopper tapped Buy now on — the bag and its coupon are left exactly as they were. */
export function CheckoutFlow({ buyNow = false, ...props }: Props & { buyNow?: boolean }) {
  return buyNow ? <BuyNowScope><CheckoutSteps buyNow {...props} /></BuyNowScope> : <CheckoutSteps {...props} />;
}

function CheckoutSteps({ addresses: initial, onlinePayments = true, gateway = false, walletBalance = 0, buyNow = false }: Props & { buyNow?: boolean }) {
  const router = useRouter();
  const mounted = useMounted();
  const cart = useCartPricing();
  const { loaded } = useStoreData();
  const { shipping, area: deliveryArea, setArea, codFee: codSetting } = useDelivery();
  const { clear, setQty, remove, coupon: couponCode } = useLinesSource();

  const [step, setStep] = useState(SUMMARY);
  const [addrs, setAddrs] = useState(initial);
  const [addrId, setAddrId] = useState(initial.find((a) => a.isDefault)?.id ?? initial[0]?.id ?? "");
  const [adding, setAdding] = useState(false);
  const [useWallet, setUseWallet] = useState(true);   // wallet money is used by default; the shopper can switch it off
  const [pay, setPay] = useState<Pay>(onlinePayments ? "upi" : "cod");
  const [f, setF] = useState({ vpa: "", card: "", name: "", exp: "", cvv: "", bank: "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [placing, setPlacing] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  // the money: wallet tier follows the value of the items (after coupons); the cash-on-delivery fee only counts once you are choosing how to pay
  const itemsValue = Math.max(0, cart.subtotal - cart.discount);
  const codFee = step === PAYMENT && pay === "cod" ? codSetting : 0;
  const beforeWallet = cart.total + codFee;
  const canUseWallet = walletToUse(walletBalance, itemsValue, beforeWallet);
  const walletUse = useWallet ? canUseWallet : 0;
  const finalTotal = Math.max(0, beforeWallet - walletUse);
  const blocked = cart.lines.some((l) => stockIssue(l)?.blocking);

  // the address decides the area, and the area decides the delivery fee: keep them in step as the shopper picks an address
  const chosen = addrs.find((a) => a.id === addrId);
  const chosenArea = chosen ? areaOfAddress(shipping, chosen) : null;
  useEffect(() => { if (chosenArea) setArea(chosenArea); }, [chosenArea, setArea]);

  if (!mounted || !loaded) return <div className="container-page space-y-4 py-8"><Skeleton className="h-8 w-48" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>;
  if (cart.count === 0) {
    return <div className="container-page py-16"><EmptyState icon={<ShoppingBag />} title="Nothing to check out" body="Your bag is empty." action={<Button href="/shop">Continue shopping</Button>} /></div>;
  }

  const addr = addrs.find((a) => a.id === addrId);
  const setField = (k: keyof typeof f, v: string) => { setF((p) => ({ ...p, [k]: v })); setErrs((e) => ({ ...e, [k]: "" })); };

  const validatePay = () => {
    const e: Record<string, string> = {};
    if (pay === "upi" && !gateway && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(f.vpa.trim())) e.vpa = "Enter a valid UPI ID, e.g. name@okhdfc";
    if (pay === "card" && !gateway) {
      if (f.card.replace(/\s/g, "").length !== 16) e.card = "Enter the 16-digit card number";
      if (!f.name.trim()) e.name = "Enter the name on card";
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(f.exp)) e.exp = "Use MM/YY";
      if (!/^\d{3,4}$/.test(f.cvv)) e.cvv = "3 or 4 digits";
    }
    if (pay === "netbanking" && !gateway && !f.bank) e.bank = "Choose your bank";
    setErrs(e);
    return !Object.keys(e).length;
  };

  const toAddress = () => { if (blocked) { toast.error("Fix the items marked in red first."); return; } setStep(ADDRESS); };
  const toPayment = () => { if (!addr) { toast.error("Choose a delivery address."); return; } setStep(PAYMENT); };

  const place = async () => {
    if (placing) return;
    if (blocked) { setStep(SUMMARY); toast.error("Fix the items marked in red first."); return; }
    if (!addr) { setStep(ADDRESS); toast.error("Choose a delivery address."); return; }
    if (!validatePay()) return;
    setPlacing(true);
    // show the pink bar immediately — the request + Razorpay modal can take several seconds
    startRouteProgress();
    const res = await placeOrder({
      lines: cart.lines.map((l) => ({ productId: l.productId, color: l.color, size: l.size, qty: l.qty })),
      address: { name: addr.name, phone: addr.phone, line1: addr.line1, line2: addr.line2, city: addr.city, area: areaOfAddress(shipping, addr), state: addr.state, pincode: addr.pincode },
      method: pay, coupon: couponCode, wallet: walletUse,
    });
    let number: string, total: number;
    if (res.ok) {
      number = res.number; total = res.total;
      if (pay !== "cod" && res.total > 0) {   // online payment: open Razorpay for what is left after the wallet
        const pr = await payWithRazorpay(res.orderId);
        if (pr.status !== "paid") {
          // Payment was dismissed or failed → auto-cancel the order so the shopper never sees a
          // ghost "placed" order and stock / wallet / coupon all roll back cleanly on the server.
          // Fire-and-forget: the server-side rollback (stock + wallet + coupon) is authoritative;
          // if the network drops here the next paid attempt will fail cleanly, not double-charge.
          // abandonPayment (not cancelOrder): the shopper gets a "payment not completed" email, never "order cancelled".
          const reason = pr.status === "dismissed" ? "Payment window closed" : `Payment failed: ${pr.message}`;
          void abandonPayment(res.orderId, reason).catch((e) => console.error("[checkout] abandon-on-dismiss failed", e));
          // Cart is untouched so the shopper lands back on /cart with every item still in place
          // and can retry whenever they want — no reload, no re-pick of sizes/colors.
          setPlacing(false);
          toast.error(pr.status === "dismissed"
            ? "Payment cancelled — your cart is saved. Try again whenever you're ready."
            : pr.message || "Payment failed. Your cart is saved — please try again.");
          router.replace("/cart");
          return;
        }
      }
    }
    else if (res.demo) {   // no database connected: simulate so the demo flow still works
      await new Promise((r) => setTimeout(r, 1100));
      number = demoOrderNumber();
      total = finalTotal;
    } else {
      setPlacing(false);
      if (/sign in/i.test(res.error)) { router.push("/login?next=/checkout"); return; }
      if (/left|stock|sold out|available|coupon/i.test(res.error)) setStep(SUMMARY);   // something about the items changed — show them again
      toast.error(res.error); return;
    }
    try { sessionStorage.setItem("mana-last-order", JSON.stringify({ number, total, count: cart.count, pay, city: addr.city, name: addr.name, items: cart.lines.slice(0, 4).map((l) => ({ s: l.product.photo, c: l.colorHex, n: variantName(l.product, l.color) })) })); } catch { /* private mode */ }
    clear(); toast.success("Order placed!");
    router.replace(`/order-confirmed/${number}`);
  };

  const panel = (i: number, title: string, summary: React.ReactNode, body: React.ReactNode) => {
    const open = step === i, done = step > i;
    return (
      <section className={cn("rounded-3xl border-2 bg-card shadow-card transition-colors", open ? "border-neutral-950" : "border-line-strong")} aria-labelledby={`st-${i}`}>
        <header className="flex items-center gap-3 p-4 md:p-5">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold", done ? "bg-success text-white" : open ? "bg-primary text-primary-fg" : "bg-bg-subtle text-muted")}>{done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}</span>
          <div className="min-w-0 flex-1"><h2 id={`st-${i}`} className="text-base font-extrabold md:text-[17px]">{title}</h2>{done && <div className="truncate text-[13px] font-medium text-muted">{summary}</div>}</div>
          {done && <button onClick={() => setStep(i)} className="text-sm font-bold underline underline-offset-4">Change</button>}
        </header>
        {open && <div className="border-t-2 border-line p-4 pt-5 md:p-5 md:pt-6">{body}</div>}
      </section>
    );
  };

  // With a payment gateway the shopper picks UPI / card / bank inside the payment window, so here it is one choice: "Pay online".
  // (The order records what they really used once the payment goes through.)
  const payOptions: { id: Pay; label: string; sub: string; icon: React.ReactNode }[] = [
    ...(gateway
      ? [{ id: "upi" as Pay, label: "Pay online", sub: "UPI, debit / credit card, net banking — you choose on the next screen", icon: <CreditCard className="size-5" /> }]
      : [
          { id: "upi" as Pay, label: "UPI", sub: "GPay, PhonePe, Paytm & more", icon: <Smartphone className="size-5" /> },
          { id: "card" as Pay, label: "Credit / Debit card", sub: "Visa, Mastercard, RuPay", icon: <CreditCard className="size-5" /> },
          { id: "netbanking" as Pay, label: "Net banking", sub: "All major banks", icon: <Building2 className="size-5" /> },
        ]),
    { id: "cod", label: "Cash on delivery", sub: codSetting > 0 ? `₹${codSetting} handling fee` : "Pay when your order arrives", icon: <Banknote className="size-5" /> },
  ];

  const mobileAction = step === SUMMARY
    ? <Button size="lg" disabled={blocked} onClick={toAddress} className="flex-1 rounded-full">Continue</Button>
    : step === ADDRESS
      ? <Button size="lg" disabled={!addr} onClick={toPayment} className="flex-1 rounded-full">Continue to payment</Button>
      : <Button size="lg" loading={placing} onClick={place} className="flex-1 rounded-full"><Lock className="size-4" /> {finalTotal === 0 ? "Place order" : `Pay ${formatINR(finalTotal)}`}</Button>;

  return (
    <div className="checkout-bold container-page pb-32 pt-4 md:pb-12 md:pt-8">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1 className="font-display text-[30px] font-extrabold tracking-tight md:text-4xl">Checkout</h1>
        <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-line-strong px-3 py-1 text-xs font-bold text-fg"><Lock className="size-3.5" /> Secure</span>
      </div>
      <Stepper steps={STEPS} current={step} className="mb-6 max-w-xl" />

      {/* on phones, once you have left the summary step it stays one tap away */}
      {step > SUMMARY && (
        <details open={summaryOpen} onToggle={(e) => setSummaryOpen((e.target as HTMLDetailsElement).open)} className="mb-5 rounded-2xl border-2 border-line-strong bg-card lg:hidden">
          <summary className="flex min-h-14 cursor-pointer items-center justify-between px-4 text-sm font-medium"><span>Order summary · {cart.count} {cart.count === 1 ? "item" : "items"}</span><span className="flex items-center gap-2 font-semibold tabular">{formatINR(finalTotal)}<ChevronDown className="size-4 text-muted" /></span></summary>
          <div className="space-y-4 border-t border-line p-4">
            <SummaryItems lines={cart.lines} />
            <PriceBreakdown cod={codFee > 0} wallet={walletUse} />
          </div>
        </details>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:gap-12">
        <div className="min-w-0 space-y-3.5">
          {/* 1 · ORDER SUMMARY: what you are buying, coupon, wallet, price */}
          {panel(SUMMARY, "Order summary", `${cart.count} ${cart.count === 1 ? "item" : "items"} · ${formatINR(itemsValue)}${walletUse > 0 ? ` · ${formatINR(walletUse)} from wallet` : ""}`, (
            <div className="space-y-5">
              {buyNow && <p className="rounded-2xl bg-bg-subtle px-4 py-3 text-[13px] text-muted">You are buying just this item. Your bag is untouched — <Link href="/cart" className="font-medium text-fg underline underline-offset-4">view bag</Link>.</p>}
              <ul className="divide-y divide-line">
                {cart.lines.map((l) => {
                  const issue = stockIssue(l);
                  return (
                    <li key={l.key} className="flex gap-3 py-4 first:pt-0">
                      <Link href={`/product/${l.product.slug}`} className="aspect-[3/4] w-[72px] shrink-0 overflow-hidden rounded-xl sm:w-20"><ProductImage photo={l.product.photo} seed={l.product.id} color={l.colorHex} src={l.colorImage ?? l.product.image} sizes="80px" /></Link>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-subtle">{l.product.sellerName}</p>
                        <Link href={`/product/${l.product.slug}`} className="line-clamp-2 text-sm font-medium leading-snug">{variantName(l.product, l.color)}</Link>
                        <p className="mt-0.5 text-xs text-muted">{l.color} · Size {l.size}</p>
                        {issue && <p role={issue.blocking ? "alert" : undefined} className={cn("mt-1 text-xs font-semibold", issue.blocking ? "text-danger" : "text-warning")}>{issue.text}</p>}
                        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
                          <QuantityStepper size="sm" value={l.qty} onChange={(n) => setQty(l.key, n)} />
                          <div className="flex items-center gap-1">
                            <span className="text-sm font-semibold tabular">{formatINR(l.lineTotal)}</span>
                            <button aria-label={`Remove ${variantName(l.product, l.color)}`} onClick={() => { remove(l.key); toast.info(buyNow ? "Item removed" : "Removed from bag"); }} className="grid size-9 place-items-center rounded-full text-muted hover:bg-danger-bg hover:text-danger"><Trash2 className="size-4" /></button>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div>
                <h3 className="mb-2.5 text-sm font-extrabold">Coupon</h3>
                <CouponBox />
                {cart.couponError && <p className="mt-2 text-xs text-danger">{cart.couponError}</p>}
              </div>

              <WalletCard balance={walletBalance} itemsValue={itemsValue} canUse={canUseWallet} on={useWallet} onChange={setUseWallet} />

              <div className="rounded-2xl border-2 border-line bg-bg-subtle p-4">
                <h3 className="mb-3 text-sm font-extrabold">Price details</h3>
                <PriceBreakdown wallet={walletUse} />
                {codSetting > 0 && <p className="mt-3 text-xs text-muted">Cash on delivery adds a ₹{codSetting} handling fee — you will see it when you choose how to pay.</p>}
              </div>

              <Button size="lg" full disabled={blocked} onClick={toAddress} className="hidden rounded-full lg:inline-flex">{blocked ? "Fix the items marked in red" : "Continue to address"}</Button>
            </div>
          ))}

          {/* 2 · ADDRESS & DELIVERY */}
          {panel(ADDRESS, "Address & delivery", addr && <>{addr.name}, {addr.line1}, {addr.city} {addr.pincode} · {DELIVERY_PROMISE}</>, (
            <div className="space-y-3">
              {addrs.length === 0 && <p className="rounded-2xl bg-bg-subtle px-4 py-3 text-[13px] text-muted">You have no saved address yet — add where we should deliver.</p>}
              {addrs.map((a) => (
                <Radio key={a.id} name="address" value={a.id} checked={addrId === a.id} onChange={setAddrId} className="items-start">
                  <div className="flex items-center gap-2"><span className="text-sm font-extrabold">{a.name}</span><span className="rounded-full border-2 border-line px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-fg">{a.label}</span></div>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{a.line1}{a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} – {a.pincode}</p>
                  <p className="mt-0.5 text-[13px] text-muted">Mobile: {a.phone}</p>
                </Radio>
              ))}
              <button onClick={() => setAdding(true)} className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-line-strong text-sm font-bold hover:bg-bg-subtle"><Plus className="size-4" /> Add a new address</button>

              <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-line-strong bg-card p-3.5">
                <div><span className="flex items-center gap-2 text-sm font-extrabold"><Truck className="size-4" /> Delivery to {deliveryArea} · {DELIVERY_PROMISE}</span><p className="mt-0.5 text-[13px] text-muted">Delivery within 24 hours of your order. The charge depends on your area — it changes if you pick an address in another area.</p></div>
                <span className="text-sm font-extrabold text-success">{cart.shipping === 0 ? "Free" : formatINR(cart.shipping)}</span>
              </div>
              <Button size="lg" full disabled={!addr} onClick={toPayment} className="hidden rounded-full lg:inline-flex">Continue to payment</Button>
            </div>
          ))}

          {/* 3 · PAYMENT */}
          {panel(PAYMENT, "Payment", null, (
            <div className="space-y-3">
              <WalletCard balance={walletBalance} itemsValue={itemsValue} canUse={canUseWallet} on={useWallet} onChange={setUseWallet} />
              {!onlinePayments && <p className="rounded-2xl bg-bg-subtle px-4 py-3 text-[13px] text-muted">Pay when your order arrives — online payments are coming soon.</p>}
              {payOptions.filter((o) => onlinePayments || o.id === "cod").map((o) => (
                <div key={o.id}>
                  <Radio name="pay" value={o.id} checked={pay === o.id} onChange={(v) => { setPay(v as Pay); setErrs({}); }}>
                    <div className="flex items-center gap-3"><span className="text-muted">{o.icon}</span><span><span className="block text-sm font-extrabold">{o.label}</span><span className="block text-xs font-medium text-muted">{o.sub}</span></span></div>
                  </Radio>
                  {!gateway && pay === o.id && o.id === "upi" && (
                    <div className=" mt-2 rounded-2xl bg-bg-subtle p-4"><Field label="UPI ID" htmlFor="vpa" error={errs.vpa}><Input id="vpa" autoCapitalize="none" placeholder="yourname@okhdfc" value={f.vpa} onChange={(e) => setField("vpa", e.target.value)} invalid={!!errs.vpa} /></Field></div>
                  )}
                  {!gateway && pay === o.id && o.id === "card" && (
                    <div className=" mt-2 space-y-3.5 rounded-2xl bg-bg-subtle p-4">
                      <Field label="Card number" htmlFor="cc" error={errs.card}><Input id="cc" inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" maxLength={19} value={f.card} onChange={(e) => setField("card", e.target.value.replace(/\D/g, "").replace(/(.{4})/g, "$1 ").trim())} invalid={!!errs.card} /></Field>
                      <Field label="Name on card" htmlFor="cn" error={errs.name}><Input id="cn" autoComplete="cc-name" value={f.name} onChange={(e) => setField("name", e.target.value)} invalid={!!errs.name} /></Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Expiry" htmlFor="ce" error={errs.exp}><Input id="ce" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" maxLength={5} value={f.exp} onChange={(e) => { let v = e.target.value.replace(/[^\d]/g, ""); if (v.length > 2) v = `${v.slice(0, 2)}/${v.slice(2, 4)}`; setField("exp", v); }} invalid={!!errs.exp} /></Field>
                        <Field label="CVV" htmlFor="cv" error={errs.cvv}><Input id="cv" inputMode="numeric" type="password" autoComplete="cc-csc" maxLength={4} value={f.cvv} onChange={(e) => setField("cvv", e.target.value.replace(/\D/g, ""))} invalid={!!errs.cvv} /></Field>
                      </div>
                    </div>
                  )}
                  {!gateway && pay === o.id && o.id === "netbanking" && (
                    <div className=" mt-2 rounded-2xl bg-bg-subtle p-4"><Field label="Choose your bank" htmlFor="bk" error={errs.bank}><Select id="bk" value={f.bank} onChange={(e) => setField("bank", e.target.value)} invalid={!!errs.bank}><option value="">Select bank</option>{["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra Bank"].map((b) => <option key={b}>{b}</option>)}</Select></Field></div>
                  )}
                </div>
              ))}
              <Button size="lg" full loading={placing} onClick={place} className="hidden rounded-full lg:inline-flex"><Lock className="size-4" /> {finalTotal === 0 ? "Place order" : `Pay ${formatINR(finalTotal)}`}</Button>
              <p className="text-center text-xs text-muted">By placing your order you agree to our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy policy</Link>.</p>
            </div>
          ))}
        </div>

        {/* desktop: what you are buying stays in view the whole way */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4 rounded-3xl border-2 border-line-strong bg-card p-5 shadow-card">
            <h2 className="border-b-2 border-neutral-950 pb-2.5 text-base font-extrabold">Your order</h2>
            <SummaryItems lines={cart.lines} />
            <PriceBreakdown cod={codFee > 0} wallet={walletUse} className="border-t border-line pt-4" />
            {addr && step > SUMMARY && <p className="flex gap-2 rounded-xl bg-bg-subtle p-3 text-xs text-muted"><MapPin className="mt-0.5 size-4 shrink-0" /> Delivering to {addr.name}, {addr.city} {addr.pincode}</p>}
          </div>
        </aside>
      </div>

      {/* phones: the total and the next action are always in reach */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line-strong bg-card/97 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-md items-center gap-4">
          <div className="min-w-0"><p className="text-xs font-bold text-muted">{walletUse > 0 ? "To pay (wallet applied)" : "To pay"}</p><p className="text-xl font-extrabold leading-tight tabular">{formatINR(finalTotal)}</p></div>
          {mobileAction}
        </div>
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} side="dialog" title="Add new address">
        <AddressForm onCancel={() => setAdding(false)} onSave={async (a) => {
          const tempId = a.id?.startsWith("a") ? a.id : `a${Date.now()}`;
          const optimisticAddr: Address = { ...a, id: tempId };

          // Instant UI feedback: close sheet and select new address immediately with zero lag
          setAdding(false);
          setAddrs((l) => [optimisticAddr, ...l.map((x) => (a.isDefault ? { ...x, isDefault: false } : x))]);
          setAddrId(tempId);
          toast.success("Address added");

          // Persist in background
          try {
            const r = await saveAddress({ ...a, label: a.label });
            if (r.ok && r.id) {
              setAddrs((l) => l.map((x) => (x.id === tempId ? { ...x, id: r.id } : x)));
              setAddrId((curr) => (curr === tempId ? r.id : curr));
            } else if (!r.ok && !r.demo) {
              setAddrs((l) => l.filter((x) => x.id !== tempId));
              toast.error(r.error);
            }
          } catch {
            // Background save failed
          }
        }} />
      </Sheet>
    </div>
  );
}

/** A read-only list of what is in the order (thumbnail, name, option, price). */
function SummaryItems({ lines }: { lines: ReturnType<typeof useCartPricing>["lines"] }) {
  return (
    <ul className="max-h-60 space-y-3 overflow-y-auto pr-1">
      {lines.map((l) => (
        <li key={l.key} className="flex items-center gap-3">
          <span className="relative size-14 shrink-0 overflow-hidden rounded-xl"><ProductImage photo={l.product.photo} seed={l.product.id} color={l.colorHex} src={l.colorImage ?? l.product.image} sizes="56px" /><span className="absolute right-0.5 top-0.5 grid size-4 place-items-center rounded-full bg-ink text-[10px] text-white">{l.qty}</span></span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{variantName(l.product, l.color)}</span><span className="block text-xs text-muted">{l.color} · {l.size}</span></span>
          <span className="text-sm font-medium tabular">{formatINR(l.lineTotal)}</span>
        </li>
      ))}
    </ul>
  );
}
