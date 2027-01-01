"use client";

import Link from "@/components/ui/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

/**
 * "Take me back to where I was": remembers the last list page you looked at in each section (with its filters, e.g.
 * /admin/products/group/men?cat=men-jeans) so saving, cancelling or pressing ← on an edit page returns there instead of
 * dropping you on the section's default list. Kept in sessionStorage — per tab, gone when the tab closes.
 */
const KEY = "mana-list-memory";
// every top-level page of the admin and seller apps (and the Men / Women product groups) is a list worth returning to;
// the section is its first path segment — detail pages (/orders/123, /products/new …) are deeper, so they never match
const LIST = /^\/(admin|seller)\/((?!login$|register$)[^/]+(?:\/group\/[^/]+)?)$/;

const read = (): Record<string, string> => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? "{}"); } catch { return {}; } };

/** The remembered list for a section ("/admin/products"), or the section itself when nothing is remembered. Client-side only. */
export function listUrl(section: string): string {
  if (typeof window === "undefined") return section;
  const url = read()[section];
  // only ever return a path inside the same section — never anything an outside page could have planted
  return url && (url === section || url.startsWith(section + "/") || url.startsWith(section + "?")) ? url : section;
}

function Tracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    const m = LIST.exec(pathname);
    if (!m) return;
    const section = `/${m[1]}/${m[2].split("/")[0]}`;
    try { sessionStorage.setItem(KEY, JSON.stringify({ ...read(), [section]: pathname + (search ? `?${search}` : "") })); } catch { /* private mode */ }
  }, [pathname, search]);
  return null;
}
export const ListMemory = () => <Suspense fallback={null}><Tracker /></Suspense>;

/** "← Products" link on an edit / detail page: goes to the list you came from (right-click / new tab still use the plain section). */
export function BackLink({ href, label, remember, className }: { href: string; label: string; remember?: boolean; className?: string }) {
  const router = useRouter();
  return (
    <Link href={href} className={className} onClick={remember ? (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      const to = listUrl(href);
      if (to !== href) { e.preventDefault(); router.push(to); }
    } : undefined}>← {label}</Link>
  );
}
