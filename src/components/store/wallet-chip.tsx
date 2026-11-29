"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Wallet } from "lucide-react";
import { getWalletBalance } from "@/lib/actions/store";
import { cn } from "@/lib/utils";

/** Signed-in only: shows the user's ManaBrand wallet balance in the navbar so they notice it before checkout.
 *  Fetched client-side after mount so the server layout stays cacheable. */
const hasLoginCookie = () => /(?:^|;\s*)sb-[^=]*-auth-token/.test(document.cookie);
const noSubscribe = () => () => {};

export function WalletChip({ variant = "desktop" }: { variant?: "desktop" | "mobile" }) {
  const signedIn = useSyncExternalStore(noSubscribe, hasLoginCookie, () => false);
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    if (!signedIn) { setBalance(null); return; }
    let cancelled = false;
    (async () => { const b = await getWalletBalance(); if (!cancelled) setBalance(b); })();
    return () => { cancelled = true; };
  }, [signedIn]);

  if (!signedIn || balance === null || balance <= 0) return null;

  if (variant === "mobile") {
    return (
      <Link href="/account/wallet" className="flex items-center justify-between rounded-2xl border border-line bg-accent-soft p-4">
        <span className="flex items-center gap-2.5"><Wallet className="size-5 text-accent" /><span className="text-sm font-semibold text-fg">Wallet balance</span></span>
        <span className="text-base font-bold tabular text-accent">₹{balance}</span>
      </Link>
    );
  }
  return (
    <Link href="/account/wallet" aria-label={`Wallet balance ₹${balance}`}
      className={cn("hidden h-9.5 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-[13px] font-bold text-white transition-colors hover:border-accent hover:bg-accent/15 hover:text-accent sm:h-10 sm:text-[14px] md:inline-flex")}>
      <Wallet className="size-[17px] text-accent" />
      <span className="tabular">₹{balance}</span>
    </Link>
  );
}
