/**
 * Unisex products. The admin switches "Unisex" on for a product (for example men's jeans) and it then shows in BOTH the Men and the
 * Women section. It is stored as the tag "unisex" on the product, so it needs no database change.
 *
 * In a category page it appears in the matching category on the other side (men's jeans ↔ women's jeans, t-shirts ↔ tops, …);
 * on the whole Men / Women page it appears wherever it is unisex. Search and the shop show it once, as always.
 */
export const UNISEX_TAG = "unisex";

/** Which category on the other side a unisex product also belongs to. */
const PAIRS: [string, string][] = [
  ["men-jeans", "women-jeans"],
  ["men-t-shirts", "women-tops-tees"],
  ["men-pants-trousers", "women-pants-leggings"],
  ["men-ethnic-wear", "women-ethnic-wear"],
];
const MIRROR = new Map<string, string>(PAIRS.flatMap(([a, b]) => [[a, b], [b, a]] as [string, string][]));

export const unisexMirror = (categorySlug: string): string | undefined => MIRROR.get(categorySlug);
export const isUnisexTags = (tags?: string[] | null): boolean => !!tags?.includes(UNISEX_TAG);
