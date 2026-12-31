"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { cardKey } from "@/lib/variant";
import type { Product } from "@/types";
import type { ProductQuery } from "@/lib/data";
import { ProductCard } from "./product-card";

/**
 * Replaces page numbers: the first 12 products come with the page, and the rest follow on the same page as the shopper scrolls — one batch after
 * another until every product has been shown. No clicking, no new page. (Without JavaScript the page numbers are still there, see ListingView.)
 */
export function MoreProducts({ query, nextPage, pages, total, className }: { query: ProductQuery; nextPage: number; pages: number; total: number; className?: string }) {
  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(nextPage);
  const [done, setDone] = useState(nextPage > pages);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  const seen = useRef(new Set<string>());

  const load = useCallback(async () => {
    if (busy.current || done) return;
    busy.current = true; setLoading(true); setFailed(false);
    try {
      const res = await fetch(`/api/listing?page=${page}&query=${encodeURIComponent(JSON.stringify(query))}`);
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { items: Product[]; pages: number };
      const fresh = data.items.filter((p) => { const k = cardKey(p); if (seen.current.has(k)) return false; seen.current.add(k); return true; });
      setItems((l) => [...l, ...fresh]);
      setPage(page + 1);
      if (page >= data.pages || data.items.length === 0) setDone(true);
    } catch { setFailed(true); }
    finally { busy.current = false; setLoading(false); }
  }, [page, done, query]);

  // start the next batch a little BEFORE the shopper reaches the bottom, so they rarely wait
  useEffect(() => {
    const el = end.current; if (!el || done || failed) return;
    const io = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) void load(); }, { rootMargin: "1200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [load, done, failed, items.length]);

  return (
    <>
      {items.length > 0 && (
        <div className={cn("mt-2.5 grid grid-cols-2 gap-x-2.5 gap-y-5 md:mt-5 md:grid-cols-3 md:gap-x-5 md:gap-y-8 xl:grid-cols-4", className)}>
          {items.map((p) => <ProductCard key={cardKey(p)} product={p} />)}
        </div>
      )}
      <div ref={end} aria-live="polite" className="py-8 text-center">
        {loading && <span className="inline-flex items-center gap-2 text-sm font-semibold text-muted"><Loader2 className="size-4 animate-spin" /> Loading more products…</span>}
        {failed && <div className="space-y-2"><p className="text-sm font-medium text-muted">Couldn’t load more products.</p><Button variant="outline" onClick={() => void load()} className="rounded-full">Try again</Button></div>}
        {done && !loading && <p className="text-sm font-semibold text-muted">That’s everything — you’ve seen all {total} {total === 1 ? "product" : "products"} 🎉</p>}
      </div>
    </>
  );
}
