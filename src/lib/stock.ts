/** Stock is kept per colour AND size. Demo data has no per-colour breakdown, so it falls back to the size total. */
interface Stocked {
  sizes: string[];
  stock: Record<string, number>;
  stockByColor?: Record<string, Record<string, number>>;
}

/** Units of one size in one colour. */
export function unitsOf(p: Stocked, color: string | undefined, size: string): number {
  const row = color !== undefined ? p.stockByColor?.[color] : undefined;
  return row ? (row[size] ?? 0) : (p.stock[size] ?? 0);
}

export const colorUnits = (p: Stocked, color: string) => p.sizes.reduce((a, s) => a + unitsOf(p, color, s), 0);

/** Index of the first colour that still has something to sell (0 when everything is sold out). */
export function firstInStockColor(p: Stocked & { colors: { name: string }[] }): number {
  const i = p.colors.findIndex((c) => colorUnits(p, c.name) > 0);
  return i < 0 ? 0 : i;
}

/** For the chosen colour: other colours that have sizes this one has run out of — "S, L are available in White". */
export function availableElsewhere(p: Stocked & { colors: { name: string }[] }, color: string) {
  const soldHere = p.sizes.filter((s) => unitsOf(p, color, s) === 0);
  if (!soldHere.length) return [];
  return p.colors
    .map((c, index) => ({ index, name: c.name, sizes: c.name === color ? [] : soldHere.filter((s) => unitsOf(p, c.name, s) > 0) }))
    .filter((x) => x.sizes.length > 0);
}

/** Every colour × size with its units (the editing grid). Without a per-colour breakdown the size totals go on the first colour. */
export function stockGrid(p: Stocked & { colors: { name: string }[] }): Record<string, Record<string, number>> {
  return Object.fromEntries(p.colors.map((c, i) => [c.name, Object.fromEntries(p.sizes.map((s) => [
    s, p.stockByColor ? (p.stockByColor[c.name]?.[s] ?? 0) : i === 0 ? (p.stock[s] ?? 0) : 0,
  ]))]));
}
