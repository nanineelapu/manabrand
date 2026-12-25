/** Each colour variant can carry its own product name ("Black Stripes Baggy Jeans"); blank = the product's name. */
export function variantName(p: { name: string; colors: { name: string; title?: string }[] }, color: string | undefined): string {
  const t = color ? p.colors.find((c) => c.name === color)?.title?.trim() : undefined;
  return t || p.name;
}
