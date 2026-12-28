"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { toast, useWishlist } from "@/lib/stores";
import { useMounted } from "@/lib/stores/hydrate";
import { cn } from "@/lib/utils";

/** `dark` = black round button with a white icon (product photo); saved turns the heart pink, with a pop + ring. */
export function WishlistButton({
  productId, className, variant = "overlay", label,
}: { productId: string; className?: string; variant?: "overlay" | "outline" | "dark"; label?: string }) {
  const mounted = useMounted();
  // Narrow the selector to just THIS product's membership (boolean) — so that adding/removing one
  // product on a listing page doesn't re-render every other card's button. On /shop that's 44x cheaper.
  const isSaved = useWishlist((s) => s.ids.includes(productId));
  const toggle = useWishlist((s) => s.toggle);
  const on = mounted && isSaved;
  // animate only after a tap, never on first paint of an already-saved product
  const [tapped, setTapped] = useState(false);

  return (
    <button
      type="button" aria-pressed={on} aria-label={on ? "Remove from wishlist" : "Add to wishlist"}
      onClick={(e) => {
        e.preventDefault(); e.stopPropagation();
        setTapped(true);
        const added = toggle(productId);
        if (added) toast.success("Saved to wishlist", { label: "View", href: "/wishlist" }); else toast.info("Removed from wishlist");
      }}
      className={cn(
        "group/heart relative inline-flex items-center justify-center gap-2 transition-transform active:scale-90",
        variant === "overlay" && "size-9 rounded-full bg-white/90 backdrop-blur hover:bg-white",
        variant === "outline" && "h-[52px] rounded-ctl border border-line-strong bg-card px-4 text-[15px] font-medium hover:bg-bg-subtle",
        variant === "dark" && "size-10 rounded-full bg-neutral-950 text-white shadow-md ring-1 ring-white/10 hover:bg-black sm:size-11",
        className,
      )}
    >
      {variant === "dark" && on && tapped && <span key={`ring-${String(on)}`} aria-hidden className="animate-heart-ring pointer-events-none absolute inset-0 rounded-full border-2 border-accent" />}
      <Heart key={String(on)} className={cn("size-[18px]", variant === "dark" ? (on ? "fill-accent text-accent" : "text-white") : (on ? "fill-accent text-accent" : "text-fg"), on && tapped && "animate-heart-pop")} />
      {label && <span>{on ? "Wishlisted" : label}</span>}
    </button>
  );
}
