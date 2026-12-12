import { InstagramIcon } from "@/components/ui/brand-icons";

/** Small "follow us" strip — shown only when the admin has set an Instagram link in Site settings. */
export function InstagramFollow({ href }: { href?: string }) {
  if (!href) return null;
  return (
    <section aria-label="Follow us on Instagram" data-round className="bg-white">
      <div className="container-page py-6 md:py-8">
        <a href={href} target="_blank" rel="noopener noreferrer"
          className="group flex items-center justify-between gap-4 rounded-[22px] border border-line bg-gradient-to-r from-primary/5 via-transparent to-transparent p-4 transition-colors hover:border-primary/40 sm:p-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white">
              <InstagramIcon className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-bold tracking-tight">Follow us on Instagram</p>
              <p className="truncate text-[13px] text-muted">@manabrand.co.in · new drops, behind the scenes</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-line-strong px-4 py-2 text-[13px] font-bold transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-white">Follow</span>
        </a>
      </div>
    </section>
  );
}
