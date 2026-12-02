"use client";

import { useState } from "react";
import { Check, Copy, Gift, MessageCircle, Share2, Users } from "lucide-react";
import { toast } from "@/lib/stores";
import { formatINR } from "@/lib/utils";
import type { ReferralSummary } from "@/lib/actions/store";

/** Share card: the shopper's short link, a tap-to-copy button, WhatsApp share, native share. */
export function ReferralShare({ summary }: { summary: ReferralSummary }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary.link);
      setCopied(true); toast.success("Link copied");
      setTimeout(() => setCopied(false), 1800);
    } catch { toast.error("Could not copy the link"); }
  };
  const shareNative = async () => {
    if (!navigator.share) { copy(); return; }
    try { await navigator.share({ title: "Shop fashion on ManaBrand", text: summary.shareMessage, url: summary.link }); }
    catch { /* user cancelled */ }
  };
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(summary.shareMessage)}`;

  return (
    <div className="space-y-5">
      {/* hero card */}
      <section className="overflow-hidden rounded-[24px] border border-primary/25 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5 md:p-7">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-primary text-white"><Gift className="size-[22px]" strokeWidth={1.9} /></span>
          <div><p className="text-[12px] font-bold uppercase tracking-[0.14em] text-primary">Your referral link</p><p className="mt-0.5 text-lg font-black tracking-tight">Earn ₹50 per friend</p></div>
        </div>
        <div className="mt-5 flex items-stretch gap-2 rounded-xl border border-primary/20 bg-white p-2">
          <div className="min-w-0 flex-1 overflow-hidden px-2 py-2.5">
            <p className="truncate text-[13px] font-semibold tabular text-fg">{summary.link}</p>
            <p className="mt-0.5 text-[11px] text-muted">Code: <span className="font-mono tracking-wider">{summary.code}</span></p>
          </div>
          <button type="button" onClick={copy} aria-label="Copy link" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-[13px] font-bold text-primary-fg hover:bg-primary-hover">
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Copied" : "Copy"}
          </button>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] text-[14px] font-bold text-white hover:brightness-95">
            <MessageCircle className="size-4" /> Share on WhatsApp
          </a>
          <button type="button" onClick={shareNative} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-black bg-white text-[14px] font-bold text-black hover:bg-black hover:text-white">
            <Share2 className="size-4" /> More apps
          </button>
        </div>
      </section>

      {/* stats */}
      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-card border border-line bg-card p-3.5 text-center md:p-5"><Users className="mx-auto size-5 text-accent" /><p className="mt-2 text-lg font-semibold tabular md:text-xl">{summary.invited}</p><p className="text-xs text-muted">Invited</p></div>
        <div className="rounded-card border border-line bg-card p-3.5 text-center md:p-5"><Gift className="mx-auto size-5 text-accent" /><p className="mt-2 text-lg font-semibold tabular md:text-xl">{summary.converted}</p><p className="text-xs text-muted">Shopped</p></div>
        <div className="rounded-card border border-line bg-card p-3.5 text-center md:p-5"><span className="mx-auto block text-base font-black text-accent">₹</span><p className="mt-1.5 text-lg font-semibold tabular md:text-xl">{formatINR(summary.earnedInr)}</p><p className="text-xs text-muted">Earned</p></div>
      </section>

      <section className="rounded-card border border-line bg-card p-5 text-[13px] text-muted">
        <p className="font-semibold text-fg">How it works</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Share your link with a friend — they open it on their phone.</li>
          <li>They install the ManaBrand app and create an account from the same link.</li>
          <li>The moment they finish signing up, <b className="text-fg">₹50 lands in your wallet</b>. Your friend gets the usual ₹500 welcome credit.</li>
        </ol>
      </section>
    </div>
  );
}
