import { InstagramIcon } from "@/components/ui/brand-icons";

/** Compact single-line "follow us" strip — shown only when the admin has set an Instagram link in Site settings. */
export function InstagramFollow({ href }: { href?: string }) {
  if (!href) return null;
  return (
    <section aria-label="Follow us on Instagram" data-round className="bg-white">
      <div className="container-page py-3 md:py-7">
        <a href={href} target="_blank" rel="noopener noreferrer"
          className="group flex items-center gap-3 rounded-[12px] border border-line bg-gradient-to-r from-primary/5 via-transparent to-transparent px-3 py-2 transition-colors hover:border-primary/40 sm:rounded-[14px] sm:px-4 sm:py-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white">
            <InstagramIcon className="size-4.5" />
          </span>
          <p className="min-w-0 flex-1 truncate text-[13px] font-semibold sm:text-[14px]">
            Follow us <span className="text-muted">@manabrand.co.in</span>
          </p>
          <span className="shrink-0 rounded-[9px] bg-primary px-3.5 py-1.5 text-[12px] font-bold text-white sm:text-[13px]">Follow</span>
        </a>
      </div>
    </section>
  );
}
