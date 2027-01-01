"use client";

import Link from "@/components/ui/link";
import { useState } from "react";
import { ArrowRight, Download, Gift, Share, Smartphone, UserPlus, X } from "lucide-react";
import { useInstallApp } from "@/components/store/install-app";

/** The install + sign-up screen friends land on. Mobile Chrome/Edge gets the native install prompt on the first tap.
 *  iPhone users get the Share-sheet steps. Everyone can keep going and sign up on the web. */
export function ReferralLanding({ code, inviterName }: { code: string; inviterName: string | null }) {
  const app = useInstallApp();
  const [showIOS, setShowIOS] = useState(false);
  // "installed" is a derived view of app.installed — no local mirror needed
  const installed = app.installed;

  const install = async () => {
    if (app.canPrompt) { await app.install(); return; }
    if (app.needsIOSSteps) setShowIOS(true);
  };

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-bg px-5 py-10">
      <div className="mb-6 flex items-center gap-2 text-sm font-semibold text-primary">
        <Gift className="size-4" /> Referral invite
      </div>

      <h1 className="font-display text-3xl font-black leading-tight tracking-tight">
        {inviterName ? <>{inviterName.split(" ")[0]} sent you a ManaBrand invite</> : <>You’ve been invited to ManaBrand</>}
      </h1>
      <p className="mt-2 text-sm text-muted">Install the app and create an account to claim your <b className="text-fg">₹500 welcome gift</b> in the ManaBrand wallet.</p>

      {/* STEP 1 — Install */}
      <section className="mt-7 rounded-[24px] border border-line bg-card p-5 shadow-card">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary"><Smartphone className="size-5" /></span>
          <div className="min-w-0"><p className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Step 1</p><p className="text-[16px] font-bold">Install the app</p></div>
        </div>
        <p className="mt-3 text-sm text-muted">Faster browsing, offline bag, order updates in one tap.</p>
        {app.installed ? (
          <p className="mt-4 rounded-ctl bg-success-bg px-4 py-3 text-[13px] font-semibold text-success">App already installed on this device.</p>
        ) : app.available ? (
          <button type="button" onClick={install} className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-bold text-primary-fg">
            <Download className="size-4" /> {app.canPrompt ? "Install ManaBrand" : "Show me how"}
          </button>
        ) : (
          <p className="mt-4 rounded-ctl bg-bg-subtle px-4 py-3 text-[13px] text-muted">Your browser can’t install the app here, but you can still sign up below.</p>
        )}
      </section>

      {/* STEP 2 — Sign up with the code attached */}
      <section className="mt-4 rounded-[24px] border border-line bg-card p-5 shadow-card">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary"><UserPlus className="size-5" /></span>
          <div className="min-w-0"><p className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Step 2</p><p className="text-[16px] font-bold">Create your account</p></div>
        </div>
        <p className="mt-3 text-sm text-muted">Code <b className="rounded bg-bg-subtle px-1.5 py-0.5 font-mono tracking-wider text-fg">{code}</b> is linked to your invite — you don’t need to type it.</p>
        <Link href={`/register?ref=${code}`} className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-black bg-white text-[15px] font-bold text-black hover:bg-black hover:text-white">
          Create account <ArrowRight className="size-4" />
        </Link>
        <p className="mt-3 text-center text-[12px] text-muted">Already have an account? <Link href="/login" className="font-semibold text-fg underline underline-offset-2">Sign in</Link></p>
      </section>

      {/* STEP 3 — Reward */}
      <section className="mt-4 rounded-[24px] border border-primary/25 bg-gradient-to-br from-primary/10 to-transparent p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-primary text-white"><Gift className="size-5" /></span>
          <div className="min-w-0"><p className="text-[12px] font-bold uppercase tracking-[0.14em] text-primary">Step 3</p><p className="text-[16px] font-bold">Claim ₹500 in your wallet</p></div>
        </div>
        <p className="mt-3 text-sm text-fg/75">Every new ManaBrand customer gets <b className="text-fg">₹500</b> in their wallet to spend on orders over ₹999. {inviterName ? `${inviterName.split(" ")[0]} earns ₹50 as a thank-you the moment you sign up.` : "Your friend earns ₹50 as a thank-you the moment you sign up."}</p>
      </section>

      {installed && (
        <p className="mt-6 text-center text-[12px] text-muted">Running inside the app? Tap <Link href={`/register?ref=${code}`} className="font-semibold text-fg underline">continue to sign-up</Link>.</p>
      )}

      {showIOS && (
        <div role="dialog" aria-label="Add to Home Screen" className="fixed inset-0 z-[60] grid place-items-end bg-black/50 p-4 backdrop-blur-sm" onClick={() => setShowIOS(false)}>
          <div className="w-full rounded-[28px] bg-white p-5 text-black" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <p className="font-bold">Add ManaBrand to your Home Screen</p>
              <button type="button" aria-label="Close" onClick={() => setShowIOS(false)} className="grid size-8 place-items-center rounded-full bg-neutral-100 text-neutral-600"><X className="size-4" /></button>
            </div>
            <ol className="mt-3 space-y-2 text-sm text-neutral-700">
              <li>1. Tap the <Share className="mx-0.5 inline size-4 align-text-bottom" /> <b>Share</b> button in Safari.</li>
              <li>2. Scroll down and tap <b>Add to Home Screen</b>.</li>
              <li>3. Tap <b>Add</b> — the ManaBrand icon appears on your phone.</li>
            </ol>
          </div>
        </div>
      )}
    </main>
  );
}
