"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Minus, Plus, Save } from "lucide-react";
import { ProductImage } from "@/components/brand/product-image";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { SearchField } from "@/components/ui/form";
import { updateInventory } from "@/lib/actions/manage";
import { useAct } from "@/lib/actions/use-act";
import { cn } from "@/lib/utils";
import { stockGrid } from "@/lib/stock";
import type { Product } from "@/types";

/** product → colour → size → units */
type Grid = Record<string, Record<string, Record<string, number>>>;
const cloneGrid = (g: Grid): Grid => Object.fromEntries(Object.entries(g).map(([id, byColor]) => [id, Object.fromEntries(Object.entries(byColor).map(([c, bySize]) => [c, { ...bySize }]))]));

export function InventoryEditor({ products }: { products: Product[] }) {
  const [stock, setStock] = useState<Grid>(() => Object.fromEntries(products.map((p) => [p.id, stockGrid(p)])));
  const [q, setQ] = useState(""); const [tab, setTab] = useState("all");
  const [base, setBase] = useState<Grid>(() => Object.fromEntries(products.map((p) => [p.id, stockGrid(p)])));
  const { act, busy } = useAct();
  const total = (id: string) => Object.values(stock[id] ?? {}).reduce((a, bySize) => a + Object.values(bySize).reduce((x, y) => x + y, 0), 0);
  const colorTotal = (id: string, color: string) => Object.values(stock[id]?.[color] ?? {}).reduce((a, b) => a + b, 0);
  const dirty = useMemo(() => products.some((p) => Object.entries(base[p.id] ?? {}).some(([c, bySize]) => Object.entries(bySize).some(([s, n]) => stock[p.id]?.[c]?.[s] !== n))), [products, stock, base]);
  const rows = products.filter((p) => p.status !== "draft" && (!q || p.name.toLowerCase().includes(q.toLowerCase())) && (tab === "all" || (tab === "low" ? total(p.id) > 0 && total(p.id) <= 30 : total(p.id) === 0)));
  const count = (t: string) => products.filter((p) => p.status !== "draft" && (t === "all" || (t === "low" ? total(p.id) > 0 && total(p.id) <= 30 : total(p.id) === 0))).length;
  const bump = (id: string, color: string, size: string, d: number) => setStock((s) => ({ ...s, [id]: { ...s[id], [color]: { ...s[id][color], [size]: Math.max(0, (s[id][color]?.[size] ?? 0) + d) } } }));

  return (
    <>
      <div className="mb-4 space-y-3">
        <SearchField value={q} onChange={setQ} placeholder="Search products" className="sm:max-w-sm" />
        <Tabs variant="pill" size="sm" value={tab} onChange={setTab} items={[{ value: "all", label: "All", count: count("all") }, { value: "low", label: "Running low", count: count("low") }, { value: "out", label: "Out of stock", count: count("out") }]} />
      </div>

      <ul className="space-y-3">
        {rows.map((p) => {
          const t = total(p.id);
          return (
            <li key={p.id} className="rounded-card border border-line bg-card p-4 shadow-card md:p-5">
              <div className="flex items-center gap-3.5">
                <span className="aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-lg"><ProductImage photo={p.photo} seed={p.id} color={p.colors[0].hex} src={p.images?.[0]} /></span>
                <div className="min-w-0 flex-1"><p className="truncate text-[15px] font-semibold">{p.name}</p><p className="text-xs text-muted">SKU {p.id.toUpperCase()}</p></div>
                <div className="text-right"><p className={cn("text-xl font-semibold tabular", t === 0 ? "text-danger" : t <= 30 ? "text-warning" : "")}>{t}</p><p className="flex items-center justify-end gap-1 text-[11px] text-muted">{t <= 30 && <AlertTriangle className="size-3" />}in stock</p></div>
              </div>
              <div className="mt-4 space-y-4">
                {p.colors.map((col) => (
                  <div key={col.name}>
                    <p className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold">
                      <span className="size-4 rounded-full border border-black/10" style={{ background: col.hex }} />{col.name}
                      <span className={cn("ml-auto text-xs font-medium tabular", colorTotal(p.id, col.name) === 0 ? "text-danger" : "text-muted")}>{colorTotal(p.id, col.name) === 0 ? "Sold out" : `${colorTotal(p.id, col.name)} in stock`}</span>
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                      {p.sizes.map((s) => {
                        const n = stock[p.id]?.[col.name]?.[s] ?? 0;
                        return (
                          <div key={s} className={cn("flex items-center justify-between rounded-ctl border px-1.5 py-1", n === 0 ? "border-danger/30 bg-danger-bg/50" : "border-line bg-bg")}>
                            <button type="button" aria-label={`Decrease ${s} in ${col.name}`} onClick={() => bump(p.id, col.name, s, -1)} disabled={n === 0} className="grid size-9 place-items-center rounded-full hover:bg-black/5 disabled:opacity-30"><Minus className="size-4" /></button>
                            <span className="text-center leading-none"><span className="block text-[10px] font-semibold uppercase text-muted">{s}</span><span className="text-[15px] font-semibold tabular">{n}</span></span>
                            <button type="button" aria-label={`Increase ${s} in ${col.name}`} onClick={() => bump(p.id, col.name, s, 1)} className="grid size-9 place-items-center rounded-full hover:bg-black/5"><Plus className="size-4" /></button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </li>
          );
        })}
        {rows.length === 0 && <li className="rounded-card border border-dashed border-line-strong bg-card p-10 text-center text-sm text-muted">Nothing matches — try another filter.</li>}
      </ul>

      {dirty && (
        <div className=" sticky bottom-[calc(var(--tabbar-h)+10px+env(safe-area-inset-bottom))] z-10 mt-4 flex items-center gap-3 rounded-card border border-line bg-card p-3 shadow-pop lg:bottom-4">
          <p className="mr-auto pl-2 text-sm font-medium">You have unsaved stock changes</p>
          <Button variant="outline" onClick={() => setStock(cloneGrid(base))}>Discard</Button>
          <Button loading={busy} onClick={() => {
            const updates = products.flatMap((p) => Object.entries(stock[p.id] ?? {}).flatMap(([color, bySize]) => Object.entries(bySize).filter(([s, n]) => base[p.id]?.[color]?.[s] !== n).map(([value, n]) => ({ productId: p.id, color, value, stock: n }))));
            act(() => updateInventory(updates), { success: `Inventory updated (${updates.length} change${updates.length === 1 ? "" : "s"})`, refresh: false, onOk: () => setBase(cloneGrid(stock)) });
          }}><Save className="size-4" /> Save</Button>
        </div>
      )}
    </>
  );
}
