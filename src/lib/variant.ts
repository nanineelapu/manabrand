import type { Product } from "@/types";
import { unitsOf } from "@/lib/stock";

/** Each colour variant can carry its own product name ("Black Stripes Baggy Jeans"); blank = the product's name. */
export function variantName(p: { name: string; colors: { name: string; title?: string }[] }, color: string | undefined): string {
  const t = color ? p.colors.find((c) => c.name === color)?.title?.trim() : undefined;
  return t || p.name;
}

/**
 * Extra shop-listing cards for a product: one per colour the admin switched on ("Show in shop listing"), apart from the first
 * colour (that is the product's own card) and only while that colour still has stock. Each card has the variant's own name,
 * price and photos, and opens the product page on that colour.
 */
export function variantCards(p: Product): Product[] {
  return p.colors.flatMap((c, i) => {
    if (i === 0 || !c.listed) return [];
    const stock = Object.fromEntries(p.sizes.map((s) => [s, unitsOf(p, c.name, s)]));
    if (!Object.values(stock).some((n) => n > 0)) return [];
    return [{
      ...p, variant: c.name, name: c.title?.trim() || `${p.name} – ${c.name}`, price: c.price ?? p.price, mrp: c.mrp ?? p.mrp, stock,
      colors: [c, ...p.colors.filter((_, j) => j !== i)], images: c.images.length ? c.images : p.images,
    }];
  });
}

/** Key for a listing card — a product can appear more than once (its own card + variant cards). */
export const cardKey = (p: { id: string; variant?: string }) => (p.variant ? `${p.id}:${p.variant}` : p.id);
