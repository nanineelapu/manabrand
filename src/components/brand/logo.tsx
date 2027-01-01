import Image from "next/image";
import Link from "@/components/ui/link";
import { cn } from "@/lib/utils";

/**
 * The official ManaBrand logo. The full file (public/logo.png, 819×1024) is heavy, so small and large copies are used (…-200.png, …-480.png) and
 * shown as they are: the logo never goes through Vercel's image optimizer, so it can't break when that allowance runs out.
 */
const HEIGHT = { xs: 36, sm: 44, md: 56, lg: 96, xl: 140, "2xl": 224, "3xl": 288 } as const;
const HCLASS = { xs: "h-9", sm: "h-11", md: "h-14", lg: "h-24", xl: "h-36", "2xl": "h-56", "3xl": "h-72" } as const;
export type LogoSize = keyof typeof HEIGHT;

export function LogoImage({ size = "md", className, priority, invert }: { size?: LogoSize; className?: string; priority?: boolean; invert?: boolean }) {
  const h = HEIGHT[size];
  const big = h > 100;   // 200 px tall copy for small logos, 480 px tall for the big ones (splash screen, login)
  const src = `${invert ? "/logo-dark" : "/logo"}-${big ? 480 : 200}.png`;
  return (
    <Image src={src} alt="ManaBrand" width={big ? 384 : 160} height={big ? 480 : 200} priority={priority} unoptimized
      className={cn("w-auto select-none object-contain", HCLASS[size], className)} />
  );
}

/**
 * Logo link. `variant` adds the Admin / Seller Hub tag chip beside it.
 * `invert` and `compact` are kept for API compatibility with existing callers.
 */
export function Logo({
  variant = "store", href = "/", className, invert, compact, size,
}: { variant?: "store" | "admin" | "seller"; href?: string; className?: string; invert?: boolean; compact?: boolean; size?: LogoSize }) {
  const tag = variant === "admin" ? "Admin" : variant === "seller" ? "Seller Hub" : null;
  return (
    <Link href={href} aria-label={`ManaBrand${tag ? ` ${tag}` : ""} home`} className={cn("inline-flex items-center gap-3", className)}>
      <LogoImage size={size ?? (compact ? "xs" : "sm")} invert={invert} />
      {tag && !compact && (
        <span className={cn("px-1.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em]", invert ? "bg-white/10 text-white/80" : "bg-accent-soft text-accent-soft-fg")}>{tag}</span>
      )}
    </Link>
  );
}
