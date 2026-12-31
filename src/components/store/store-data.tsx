"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ProductColor, PhotoKind } from "@/types";
import { useCart, useWishlist } from "@/lib/stores";
import type { ShippingConfig } from "@/lib/delivery";

/** Slim product shape the browser keeps for the bag, wishlist and search. */
export interface ProductLite {
  image?: string;
  id: string; slug: string; name: string; price: number; mrp: number; photo: PhotoKind;
  colors: ProductColor[]; optionLabel: string; sizes: string[]; stock: Record<string, number>; stockByColor?: Record<string, Record<string, number>>; sellerName: string; category: string; sub: string; rating: number;
  /** shows in both the Men and the Women section */
  unisex?: boolean;
}
export interface CouponLite { code: string; description: string; type: "percent" | "flat" | "shipping"; value: number; minOrder: number; maxDiscount?: number }

interface Ctx { products: ProductLite[]; byId: Map<string, ProductLite>; /** the product list has arrived */ loaded: boolean; /** start fetching the product list (once) */ ensure: () => void; coupons: CouponLite[]; shipping: ShippingConfig }
const StoreDataCtx = createContext<Ctx | null>(null);

/**
 * Coupons and delivery prices are small and come with the page. The PRODUCT list is not: it is fetched from /api/store-products, and only when
 * something needs it — the bag or wishlist has items, the search box opens, or the bag / wishlist / checkout page is shown. A visitor who is just
 * browsing never downloads it. Until it arrives, `loaded` is false and `products` / `byId` are empty.
 */
export function StoreDataProvider({ coupons, shipping, children }: { coupons: CouponLite[]; shipping: ShippingConfig; children: React.ReactNode }) {
  const [list, setList] = useState<ProductLite[] | null>(null);
  const started = useRef(false);

  const ensure = useCallback(() => {
    if (started.current) return;
    started.current = true;
    const run = async (attempt: number): Promise<void> => {
      try {
        const res = await fetch("/api/store-products");
        if (!res.ok) throw new Error(String(res.status));
        setList((await res.json()) as ProductLite[]);
      } catch {
        if (attempt < 2) setTimeout(() => void run(attempt + 1), 1500 * (attempt + 1));
        else setList([]);   // give up: screens show an empty list, and nothing in the bag is deleted (an empty list is never trusted, see CartGuard)
      }
    };
    void run(0);
  }, []);

  // anything saved in the bag or wishlist needs the list (to show it, price it and drop products that are gone)
  const bagLines = useCart((s) => s.lines.length);
  const wished = useWishlist((s) => s.ids.length);
  useEffect(() => { if (bagLines > 0 || wished > 0) ensure(); }, [bagLines, wished, ensure]);

  const value = useMemo(() => {
    const products = list ?? [];
    return { products, byId: new Map(products.map((p) => [p.id, p])), loaded: list !== null, ensure, coupons, shipping };
  }, [list, ensure, coupons, shipping]);
  return <StoreDataCtx.Provider value={value}>{children}</StoreDataCtx.Provider>;
}

export function useStoreData() {
  const c = useContext(StoreDataCtx);
  if (!c) throw new Error("useStoreData must be used inside <StoreDataProvider>");
  return c;
}

/** For screens that cannot work without the product list (bag, checkout, wishlist, search): asks for it, and says whether it has arrived. */
export function useEnsureProducts() {
  const { ensure, loaded } = useStoreData();
  useEffect(() => { ensure(); }, [ensure]);
  return loaded;
}

/** How many items in the bag can really be bought: the badge, the bag page and checkout all count the same lines. Before the list arrives it counts every saved line. */
export function useBagCount() {
  const lines = useCart((s) => s.lines);
  const { byId, loaded } = useStoreData();
  return lines.reduce((a, l) => (!loaded || byId.has(l.productId) ? a + l.qty : a), 0);
}
