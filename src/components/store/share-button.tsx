"use client";

import { useState } from "react";
import { Check, Copy, Link2, Mail, Send, Share2 } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/lib/stores";
import { cn } from "@/lib/utils";

/** Link shoppers share: the product's permanent slug, plus ?color= when a non-default colour is showing. */
export function productShareUrl(slug: string, colorName?: string, isFirstColor = true) {
  const u = new URL(`/product/${slug}`, window.location.origin);
  if (colorName && !isFirstColor) u.searchParams.set("color", colorName);
  return u.toString();
}

/**
 * Share button. Phones / browsers with the Web Share API get the system share sheet (WhatsApp, Instagram,
 * Messages, Telegram, mail … every app that can take a link). Elsewhere a sheet offers the common apps + copy link.
 */
export function ShareButton({ slug, title, text, colorName, isFirstColor, className }: { slug: string; title: string; text: string; colorName?: string; isFirstColor?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);

  const copy = async (link: string) => {
    try { await navigator.clipboard.writeText(link); }
    catch { const t = document.createElement("textarea"); t.value = link; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 1800); toast.success("Link copied");
  };

  const onClick = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const link = productShareUrl(slug, colorName, isFirstColor);
    setUrl(link);
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title, text, url: link }); return; }
      catch (err) { if ((err as DOMException)?.name === "AbortError") return; /* closed the sheet — otherwise fall through to ours */ }
    }
    setOpen(true);
  };

  const msg = encodeURIComponent(`${text} ${url}`);
  const enc = encodeURIComponent(url);
  const apps = [
    { name: "WhatsApp", href: `https://wa.me/?text=${msg}`, bg: "bg-[#25D366]", icon: <WhatsAppIcon /> },
    { name: "Telegram", href: `https://t.me/share/url?url=${enc}&text=${encodeURIComponent(text)}`, bg: "bg-[#229ED9]", icon: <Send className="size-5" /> },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc}`, bg: "bg-[#1877F2]", icon: <span className="text-lg font-bold">f</span> },
    { name: "X", href: `https://twitter.com/intent/tweet?url=${enc}&text=${encodeURIComponent(text)}`, bg: "bg-black", icon: <span className="text-base font-bold">𝕏</span> },
    { name: "Email", href: `mailto:?subject=${encodeURIComponent(title)}&body=${msg}`, bg: "bg-neutral-700", icon: <Mail className="size-5" /> },
  ];

  return (
    <>
      <button type="button" aria-label="Share this product" onClick={onClick}
        className={cn("inline-flex size-10 items-center justify-center rounded-full bg-neutral-950 text-white shadow-md ring-1 ring-white/10 transition-transform hover:bg-black active:scale-90 sm:size-11", className)}>
        <Share2 className="size-[18px]" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} side="dialog" title="Share this product" description={title}>
        <div className="grid grid-cols-5 gap-2 pb-4">
          {apps.map((a) => (
            <a key={a.name} href={a.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className="flex flex-col items-center gap-1.5 text-[11px] font-semibold">
              <span className={cn("grid size-12 place-items-center rounded-full text-white", a.bg)}>{a.icon}</span>{a.name}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded-xl border-2 border-neutral-900 p-1.5 pl-3">
          <Link2 className="size-4 shrink-0 text-muted" />
          <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Product link" className="min-w-0 flex-1 bg-transparent text-xs font-medium outline-none" />
          <button type="button" onClick={() => copy(url)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-neutral-950 px-3 text-xs font-semibold text-white">
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Copied" : "Copy"}
          </button>
        </div>
      </Sheet>
    </>
  );
}

function WhatsAppIcon() {
  return <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.38A9.9 9.9 0 1 0 12.04 2Zm5.8 14.1c-.25.7-1.45 1.33-2 1.4-.52.07-1.17.1-1.9-.12a17 17 0 0 1-1.72-.64c-3.02-1.3-5-4.34-5.15-4.54-.15-.2-1.23-1.64-1.23-3.13s.78-2.22 1.06-2.52c.27-.3.6-.37.8-.37h.57c.18 0 .43-.07.67.51.25.6.84 2.07.92 2.22.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.3-.13.6.17.3.77 1.27 1.65 2.05 1.13 1 2.09 1.32 2.39 1.47.3.15.47.12.65-.07.17-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.07.12.07.72-.18 1.4Z" /></svg>;
}
