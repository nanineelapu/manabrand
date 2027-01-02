import { MessageCircle, Phone } from "lucide-react";
import { LogoImage } from "@/components/brand/logo";
import { MANAGER, OWNER } from "@/lib/contact";
import { waLink } from "@/lib/whatsapp";
import type { MaintenanceConfig } from "@/lib/maintenance";

/** "We're adding new products — please wait a little while." Shown to shoppers instead of the shop while maintenance mode is on. Also the live preview in the admin. */
export function MaintenancePage({ config, preview = false }: { config: MaintenanceConfig; preview?: boolean }) {
  return (
    <div data-theme="dark" className={preview ? "relative overflow-hidden rounded-[4px] bg-[#0b0b0d] text-white" : "relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#0b0b0d] text-white"}
      style={{ backgroundImage: "radial-gradient(60rem 40rem at 50% -10%, rgba(224,36,122,.28), transparent 60%), radial-gradient(40rem 30rem at 90% 110%, rgba(224,36,122,.14), transparent 60%)" }}>
      <main className="mx-auto w-full max-w-[520px] px-5 py-10 text-center">
        <LogoImage size="lg" invert className="mx-auto mb-5" />
        <span className="inline-block rounded-full bg-[#e0247a] px-3.5 py-1.5 text-[12px] font-black uppercase tracking-[0.18em]">Back very soon</span>
        <h1 className="mt-4 font-display text-[32px] font-black leading-[1.08] tracking-tight sm:text-[42px]">{config.title}</h1>
        <p className="mx-auto mt-3 max-w-[440px] text-[17px] font-medium leading-relaxed text-white/85">{config.message}</p>
        {config.backAt && <p className="mt-4 inline-block border-2 border-white/25 px-4 py-2 text-[15px] font-extrabold">{config.backAt}</p>}

        <div aria-hidden className="relative mx-auto mt-7 h-1.5 w-[min(320px,80%)] overflow-hidden rounded-full bg-white/15"><span className="maint-bar absolute inset-y-0 left-0 w-[38%] rounded-full bg-gradient-to-r from-[#e0247a] to-[#ff6ea7]" /></div>
        <p className="mt-2 text-[13px] font-semibold text-white/60">This page refreshes by itself. Just keep it open.</p>

        <section className="mx-auto mt-8 max-w-[440px] rounded-2xl border-2 border-white/15 bg-white/[0.04] p-5">
          <p className="text-[15px] font-extrabold">Need something right now?</p>
          <ul className="mt-3 space-y-3">
            {[OWNER, MANAGER].map((c) => (
              <li key={c.wa} className="rounded-xl border-2 border-white/10 p-3">
                <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-white/60">{c.label}</p>
                <p className="mt-0.5 text-[17px] font-black tabular-nums">{c.display}</p>
                <div className="mt-2.5 flex flex-wrap justify-center gap-2.5">
                  <a href={waLink(c.wa, "Hi ManaBrand! I have a question.")} rel="noopener" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#25d366] px-4 text-[14px] font-extrabold text-[#06240f]"><MessageCircle className="size-4" /> WhatsApp</a>
                  <a href={`tel:${c.tel}`} className="inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-white/35 px-4 text-[14px] font-extrabold"><Phone className="size-4" /> Call</a>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[14px] font-semibold text-white/75">or write to <a className="underline" href="mailto:care@manabrand.co.in">care@manabrand.co.in</a></p>
        </section>
        <p className="mt-6 text-[12.5px] font-semibold text-white/50">ManaBrand · Ichapuram, Srikakulam, Andhra Pradesh</p>
      </main>
    </div>
  );
}
