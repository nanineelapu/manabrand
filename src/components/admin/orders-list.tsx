"use client";

import { downloadCsv } from "@/lib/csv";
import { useMemo, useState } from "react";
import { Download, SearchX, Trash2 } from "lucide-react";
import { DeleteOrderDialog } from "@/components/admin/delete-order";
import { ListToolbar, useListFilter } from "@/components/shared/list-toolbar";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status";
import { Badge } from "@/components/ui/display";
import { codState } from "@/lib/payment-label";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/display";
import { Select } from "@/components/ui/form";
import { toast } from "@/lib/stores";
import { formatDateTime, formatINR } from "@/lib/utils";
import type { Order } from "@/types";

const groups: Record<string, (o: Order) => boolean> = {
  all: () => true,
  placed: (o) => o.status === "placed",
  processing: (o) => ["confirmed", "packed"].includes(o.status),
  shipped: (o) => ["shipped", "out_for_delivery"].includes(o.status),
  delivered: (o) => o.status === "delivered",
  closed: (o) => ["cancelled", "returned"].includes(o.status),
};
const methodLabel = { upi: "UPI", card: "Card", cod: "COD", netbanking: "Net banking", wallet: "Wallet" };
const payCell = (o: Order) => { const c = codState(o); return <span className="flex flex-wrap items-center gap-2 text-[13px] font-medium">{methodLabel[o.payment.method]} {c ? <Badge tone={c.tone} dot>{c.label}</Badge> : <StatusBadge status={o.payment.status} />}</span>; };

export function OrdersList({ orders: initial, base = "/admin", showCustomer = true, canDelete = false }: { orders: Order[]; base?: string; showCustomer?: boolean; /** admin only: a delete button on every row */ canDelete?: boolean }) {
  const f = useListFilter();
  const [gone, setGone] = useState<string[]>([]);
  const [toDelete, setToDelete] = useState<Order | null>(null);
  const orders = useMemo(() => initial.filter((o) => !gone.includes(o.id)), [initial, gone]);
  const [sort, setSort] = useState("new");
  const rows = useMemo(() => {
    const t = f.q.trim().toLowerCase();
    const r = orders.filter((o) => groups[f.tab]?.(o) && (!t || `${o.number} ${o.customerName} ${o.items.map((i) => i.name).join(" ")}`.toLowerCase().includes(t)));
    return r.sort((a, b) => sort === "high" ? b.total - a.total : sort === "low" ? a.total - b.total : +new Date(b.createdAt) - +new Date(a.createdAt));
  }, [orders, f.q, f.tab, sort]);
  const count = (k: string) => orders.filter(groups[k]).length;

  return (
    <>
      <ListToolbar {...f} placeholder="Search by order #, customer or item" tabs={[
        { value: "all", label: "All", count: count("all") }, { value: "placed", label: "To confirm", count: count("placed") },
        { value: "processing", label: "Processing", count: count("processing") }, { value: "shipped", label: "In transit", count: count("shipped") },
        { value: "delivered", label: "Delivered", count: count("delivered") }, { value: "closed", label: "Cancelled / Returned", count: count("closed") },
      ]} right={<>
        <Select aria-label="Sort orders" value={sort} onChange={(e) => setSort(e.target.value)} className="h-10 w-auto min-w-40"><option value="new">Newest first</option><option value="high">Value: high → low</option><option value="low">Value: low → high</option></Select>
        <Button variant="outline" size="sm" className="h-10" onClick={() => { downloadCsv(`orders-${new Date().toISOString().slice(0, 10)}`, [["Order", "Date", "Customer", "Items", "Total (INR)", "Payment", "Payment status", "Status", "City", "Pincode"], ...rows.map((o) => [o.number, o.createdAt.slice(0, 10), o.customerName, o.items.map((i) => `${i.name} x${i.qty}`).join("; "), o.total, o.payment.method, o.payment.status, o.status, o.address.city, o.address.pincode])]); toast.success(`Exported ${rows.length} orders`); }}><Download className="size-4" /> Export</Button>
      </>} />
      {toDelete && <DeleteOrderDialog order={toDelete} open onClose={() => setToDelete(null)} onDeleted={() => { setGone((g) => [...g, toDelete.id]); setToDelete(null); }} />}
      <DataTable rows={rows} rowKey={(o) => o.id} rowHref={(o) => `${base}/orders/${o.id}`}
        actions={canDelete ? (o) => <Button variant="ghost" size="sm" aria-label={`Delete order ${o.number}`} className="text-danger hover:bg-danger-bg" onClick={() => setToDelete(o)}><Trash2 className="size-4" /><span className="sm:sr-only">Delete</span></Button> : undefined}
        empty={<EmptyState icon={<SearchX />} title="No orders found" body="Try a different search or status." />}
        columns={[
          { key: "n", header: "Order", cell: (o) => <span className="font-semibold">{o.number}</span>, mobile: "title" },
          ...(showCustomer ? [{ key: "c", header: "Customer", cell: (o: Order) => o.customerName, mobile: "sub" as const }] : []),
          { key: "s", header: "Status", cell: (o) => <StatusBadge status={o.status} />, mobile: "right" },
          { key: "i", header: "Items", cell: (o) => <span className="text-muted">{o.items.reduce((a, b) => a + b.qty, 0)} · {o.items[0].name.slice(0, 24)}{o.items[0].name.length > 24 ? "…" : ""}</span>, mobile: "hide" },
          { key: "p", header: "Payment", cell: payCell, mobile: "row" },
          { key: "d", header: "Date", cell: (o) => <span className="text-muted">{formatDateTime(o.createdAt)}</span>, mobile: "row" },
          { key: "t", header: "Total", cell: (o) => <span className="font-semibold tabular">{formatINR(o.total)}</span>, align: "right", mobile: "row" },
        ]} />
    </>
  );
}
