import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * next/link with background prefetching OFF unless a link asks for it (`prefetch`).
 * By default Next downloads the next page of every link that scrolls into view — the whole menu, footer and category list on every visit, about 80
 * extra requests per page view — and on a hosting plan that counts every request, that was a large share of the free allowance.
 * Clicking a link still works the same; the page is fetched when it is clicked instead of beforehand.
 */
export default function Link({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...props} />;
}
