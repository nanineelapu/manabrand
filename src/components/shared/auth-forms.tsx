"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { AlertCircle, Eye, EyeOff, Gift, Lock, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { WelcomeWalletPopup } from "@/components/store/welcome-wallet-popup";
import { WELCOME_CREDIT } from "@/lib/wallet";
import { completeReset, loginStaff, loginWithPhonePin, registerCustomer, requestPinReset, type AuthResult } from "@/lib/auth/actions";
import { emailError, nameError, passwordError, phoneError, pinError } from "@/lib/auth/validation";
import { toast } from "@/lib/stores";

/* ---------------------------------------------------------------- helpers */
function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 border border-danger/30 bg-danger-bg px-3.5 py-3 text-sm text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" /> {message}
    </p>
  );
}

/** 4-digit PIN / password field with show-hide. Digits only for PINs. */
function SecretField({
  id, label, value, onChange, error, hint, pin = true, autoComplete = "current-password",
}: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; pin?: boolean; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} htmlFor={id} error={error} hint={hint}>
      <Input
        id={id} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} invalid={!!error}
        inputMode={pin ? "numeric" : undefined} maxLength={pin ? 4 : 128} placeholder={pin ? "••••" : undefined}
        className={pin ? "text-lg tracking-[0.5em]" : undefined}
        onChange={(e) => onChange(pin ? e.target.value.replace(/\D/g, "").slice(0, 4) : e.target.value)}
        trailing={
          <button type="button" aria-label={show ? "Hide" : "Show"} onClick={() => setShow(!show)} className="grid size-9 place-items-center text-subtle hover:bg-bg-subtle">
            {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        }
      />
    </Field>
  );
}

function useAuthSubmit() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string>>({});
  const run = (fn: () => Promise<AuthResult>, successMsg?: string) => {
    if (pending) return;
    setError(undefined); setFields({});
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(successMsg || "Welcome!");
        // a full reload is the one thing guaranteed to work on an installed PWA: the new session cookie is sent on
        // the first request of the new page, the Next router cache is dropped, and any stale service-worker bundle is
        // replaced. router.replace() + router.refresh() looks fine in the website browser but can keep the installed app
        // on the pre-login render — the worker already has /account in memory. See public/sw.js for the SW side.
        const asApp = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
        if (asApp) { window.location.href = res.redirectTo; return; }
        router.replace(res.redirectTo); router.refresh();
      }
      else { setError(res.error); setFields(res.fieldErrors ?? {}); }
    });
  };
  return { pending, error, fields, setFields, run, setError };
}

/* ======================================================================= LOGIN */
export function LoginForm({
  mode = "customer", area = "admin", next, forgotHref = "/forgot-password",
}: { mode?: "customer" | "staff"; area?: "admin" | "seller"; next?: string; forgotHref?: string }) {
  const { pending, error, fields, setFields, run } = useAuthSubmit();
  const [phone, setPhone] = useState(""); const [pin, setPin] = useState("");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");

  if (mode === "staff") {
    return (
      <form noValidate className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const f: Record<string, string> = {};
        const em = emailError(email); if (em) f.email = em;
        if (!password) f.password = "Enter your password";
        setFields(f); if (Object.keys(f).length) return;
        run(() => loginStaff({ email, password, area, next }));
      }}>
        <FormError message={error} />
        <Field label="Work email" htmlFor="em" error={fields.email}><Input id="em" type="email" inputMode="email" autoComplete="username" leading={<Mail className="size-4" />} value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!fields.email} /></Field>
        <SecretField id="pw" label="Password" pin={false} value={password} onChange={setPassword} error={fields.password} />
        <div className="text-right"><Link href={forgotHref} className="text-sm font-medium underline underline-offset-4">Forgot password?</Link></div>
        <Button type="submit" size="lg" full loading={pending}>Sign in</Button>
      </form>
    );
  }

  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const f: Record<string, string> = {};
      const pe = phoneError(phone); if (pe) f.phone = pe;
      if (!/^\d{4}$/.test(pin)) f.pin = "Enter your 4-digit PIN";
      setFields(f); if (Object.keys(f).length) return;
      run(() => loginWithPhonePin({ phone, pin, next }));
    }}>
      <FormError message={error} />
      <Field label="Mobile number" htmlFor="ph" error={fields.phone}>
        <Input id="ph" type="tel" inputMode="tel" autoComplete="username" placeholder="98765 43210" maxLength={14}
          leading={<span className="text-sm font-medium text-fg">+91</span>} className="pl-14" value={phone} onChange={(e) => setPhone(e.target.value)} invalid={!!fields.phone} />
      </Field>
      <SecretField id="pin" label="4-digit PIN" value={pin} onChange={setPin} error={fields.pin} />
      <div className="text-right"><Link href={forgotHref} className="text-sm font-medium underline underline-offset-4">Forgot PIN?</Link></div>
      <Button type="submit" size="lg" full loading={pending}>Sign in</Button>
    </form>
  );
}

/* ==================================================================== REGISTER */
export function RegisterForm({ next }: { next?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string>>({});
  const [v, setV] = useState({ name: "", phone: "", email: "", pin: "", confirmPin: "", terms: false });
  const [welcomeData, setWelcomeData] = useState<{ open: boolean; name: string; target: string } | null>(null);
  // Referral code comes from (1) ?ref=XXX in the URL or (2) the mb_ref cookie set by /r/[code].
  // Derived (not stored) so React stays happy about purity and we never setState inside an effect.
  const ref = useMemo(() => {
    const q = (searchParams?.get("ref") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
    if (q) return q;
    if (typeof document === "undefined") return "";
    try { const m = document.cookie.match(/(?:^|;\s*)mb_ref=([A-Z0-9]{4,16})/i); return m ? m[1].toUpperCase() : ""; } catch { return ""; }
  }, [searchParams]);

  const set = (k: keyof typeof v, val: string | boolean) => { setV((p) => ({ ...p, [k]: val })); setFields((e) => ({ ...e, [k]: "" })); };

  return (
    <>
      <form noValidate className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const f: Record<string, string> = {};
        const n = nameError(v.name); if (n) f.name = n;
        const p = phoneError(v.phone); if (p) f.phone = p;
        const em = emailError(v.email); if (em) f.email = em;
        const pe = pinError(v.pin, v.phone); if (pe) f.pin = pe;
        else if (v.pin !== v.confirmPin) f.confirmPin = "PINs don’t match";
        if (!v.terms) f.terms = "Please accept the terms to continue";
        setFields(f); if (Object.keys(f).length) return;

        if (pending) return;
        setError(undefined); setFields({});
        start(async () => {
          const res = await registerCustomer({ name: v.name, phone: v.phone, email: v.email, pin: v.pin, confirmPin: v.confirmPin, next, ref: ref || undefined });
          if (res.ok) {
            const sep = res.redirectTo.includes("?") ? "&" : "?";
            const target = `${res.redirectTo}${sep}welcome_wallet=1`;
            try {
              sessionStorage.setItem("mana_welcome_wallet", JSON.stringify({ name: v.name.trim(), amount: WELCOME_CREDIT, next: res.redirectTo }));
              window.dispatchEvent(new Event("mana_welcome_wallet_updated"));
            } catch {
              // Ignore
            }
            toast.success(`Welcome to ManaBrand! ₹${WELCOME_CREDIT} welcome credit added to your wallet 🎁`);
            setWelcomeData({ open: true, name: v.name.trim(), target });
          } else {
            setError(res.error);
            setFields(res.fieldErrors ?? {});
          }
        });
      }}>
        <div className="flex items-center gap-3.5 rounded-xl border border-accent/25 bg-accent-soft p-3.5 text-accent-soft-fg">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-fg">
            <Gift className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">₹{WELCOME_CREDIT} Welcome Bonus Gift</p>
            <p className="text-xs opacity-90">Instant ₹{WELCOME_CREDIT} in your wallet — use ₹200 to ₹350 on each order of ₹999 or more.</p>
          </div>
        </div>
        {ref && (
          <div className="flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/5 p-3 text-primary">
            <Gift className="size-4" />
            <p className="text-[13px] font-semibold">Invited with code <span className="font-mono tracking-wider">{ref}</span> — ₹50 lands in your wallet after your first order.</p>
          </div>
        )}
        <FormError message={error} />
        <Field label="Full name" htmlFor="rn" error={fields.name}><Input id="rn" autoComplete="name" value={v.name} onChange={(e) => set("name", e.target.value)} invalid={!!fields.name} /></Field>
        <Field label="Mobile number" htmlFor="rp" error={fields.phone} hint="You’ll sign in with this number.">
          <Input id="rp" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" maxLength={14}
            leading={<span className="text-sm font-medium text-fg">+91</span>} className="pl-14" value={v.phone} onChange={(e) => set("phone", e.target.value)} invalid={!!fields.phone} />
        </Field>
        <Field label="Email address" htmlFor="re" error={fields.email} hint="We send order updates, receipts and your PIN-reset link here.">
          <Input id="re" type="email" inputMode="email" autoComplete="email" leading={<Mail className="size-4" />} value={v.email} onChange={(e) => set("email", e.target.value)} invalid={!!fields.email} />
        </Field>
        <SecretField id="rpin" label="Create a 4-digit PIN" autoComplete="new-password" value={v.pin} onChange={(x) => set("pin", x)} error={fields.pin} hint="Avoid birth years, 1234 or repeated digits." />
        <SecretField id="rpin2" label="Confirm PIN" autoComplete="new-password" value={v.confirmPin} onChange={(x) => set("confirmPin", x)} error={fields.confirmPin} />
        <p className="flex items-start gap-2 bg-accent-soft px-3.5 py-3 text-[13px] text-accent-soft-fg"><ShieldCheck className="mt-0.5 size-4 shrink-0" /> Your PIN is stored securely and can never be viewed — not even by us. We will never ask for it.</p>
        <div>
          <Checkbox checked={v.terms} onChange={(b) => set("terms", b)} label={<>I agree to the <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy policy</Link></>} />
          {fields.terms && <p role="alert" className="mt-1 text-xs text-danger">{fields.terms}</p>}
        </div>
        <Button type="submit" size="lg" full loading={pending}>Create account</Button>
      </form>

      {welcomeData && (
        <WelcomeWalletPopup
          forceOpen
          initialData={{ name: welcomeData.name, amount: WELCOME_CREDIT, next: welcomeData.target }}
          onDismiss={() => {
            router.replace(welcomeData.target);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

/* ====================================================================== FORGOT */
export function ForgotForm({ backHref = "/login", expired, staff }: { backHref?: string; expired?: boolean; staff?: boolean }) {
  const [email, setEmail] = useState(""); const [err, setErr] = useState(expired ? "That reset link has expired. Request a new one below." : "");
  const [sent, setSent] = useState(false); const [pending, start] = useTransition();

  if (sent) return (
    <div className=" border border-line bg-card p-6 text-center shadow-card">
      <span className="mx-auto grid size-14 place-items-center bg-success-bg"><ShieldCheck className="size-7 text-success" /></span>
      <h2 className="mt-4 text-lg font-semibold">Check your inbox</h2>
      <p className="mt-1 text-sm text-muted">If an account uses <b className="text-fg">{email}</b>, we’ve sent a link to {staff ? "reset your password" : "set a new PIN"}. It expires soon.</p>
      <Button href={backHref} variant="outline" className="mt-5" full>Back to sign in</Button>
    </div>
  );
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const m = emailError(email); if (m) { setErr(m); return; }
      setErr("");
      start(async () => { const r = await requestPinReset(email); if (r.ok) setSent(true); else setErr(r.error ?? "Something went wrong"); });
    }}>
      <Field label="Email on your account" htmlFor="fe" error={err} hint={staff ? undefined : "Use the email you registered with."}>
        <Input id="fe" type="email" inputMode="email" autoComplete="email" leading={<Lock className="size-4" />} value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} invalid={!!err} />
      </Field>
      <Button type="submit" size="lg" full loading={pending}>Send reset link</Button>
      <Link href={backHref} className="block text-center text-sm font-medium underline underline-offset-4">Back to sign in</Link>
    </form>
  );
}

/* ================================================================ RESET (set new) */
export function ResetForm({ kind }: { kind: "pin" | "password" }) {
  const { pending, error, fields, setFields, run } = useAuthSubmit();
  const [secret, setSecret] = useState(""); const [confirm, setConfirm] = useState("");
  const isPin = kind === "pin";
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const f: Record<string, string> = {};
      const se = isPin ? pinError(secret) : passwordError(secret); if (se) f.secret = se;
      else if (secret !== confirm) f.confirm = isPin ? "PINs don’t match" : "Passwords don’t match";
      setFields(f); if (Object.keys(f).length) return;
      run(() => completeReset({ secret, confirm }));
    }}>
      <FormError message={error} />
      <SecretField id="ns" label={isPin ? "New 4-digit PIN" : "New password"} pin={isPin} autoComplete="new-password" value={secret} onChange={setSecret} error={fields.secret} />
      <SecretField id="nc" label={isPin ? "Confirm new PIN" : "Confirm new password"} pin={isPin} autoComplete="new-password" value={confirm} onChange={setConfirm} error={fields.confirm} />
      <Button type="submit" size="lg" full loading={pending}>{isPin ? "Save new PIN" : "Save new password"}</Button>
    </form>
  );
}
