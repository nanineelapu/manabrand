"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { deleteOrder } from "@/lib/actions/manage";
import { useAct } from "@/lib/actions/use-act";
import { formatINR } from "@/lib/utils";
import type { Order } from "@/types";

const IN_PROGRESS = ["placed", "confirmed", "packed", "shipped", "out_for_delivery"];

/** Asks "are you sure?" and then deletes the order from the database for good. `onDeleted` runs afterwards (leave the page / remove the row). */
export function DeleteOrderDialog({ order, open, onClose, onDeleted }: { order: Pick<Order, "id" | "number" | "status" | "total">; open: boolean; onClose: () => void; onDeleted: () => void }) {
  const { act, busy } = useAct();
  const active = IN_PROGRESS.includes(order.status);
  const delivered = order.status === "delivered";
  return (
    <Sheet open={open} onClose={onClose} side="dialog" title={`Delete order ${order.number}?`}
      description="This removes the order from the database permanently. It cannot be undone."
      footer={
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="outline" onClick={onClose} disabled={busy}>Keep order</Button>
          <Button loading={busy} className="bg-danger text-white hover:bg-danger/90" onClick={() => act(() => deleteOrder(order.id), { success: `Order ${order.number} deleted`, refresh: false, onOk: () => { onClose(); onDeleted(); }, onDemo: () => { onClose(); onDeleted(); } })}><Trash2 className="size-4" /> Delete forever</Button>
        </div>
      }>
      <div className="space-y-3 text-sm">
        <p className="rounded-xl border-2 border-line bg-bg-subtle px-3.5 py-3 font-semibold">{order.number} · {formatINR(order.total)} · <span className="capitalize">{order.status.replace(/_/g, " ")}</span></p>
        <p className="text-muted">The order, its items, its timeline and notes, and any exchange requests on it are deleted. The wallet history and the customer’s reviews stay.</p>
        {active && <p className="rounded-xl bg-warning-bg px-3.5 py-3 font-medium text-warning">This order is still in progress. It is <b>cancelled first</b> — stock goes back on the shelf, wallet money and any online payment are returned, and the customer is told — and then deleted.</p>}
        {delivered && <p className="rounded-xl bg-warning-bg px-3.5 py-3 font-medium text-warning">This order was delivered. Deleting it takes the sale out of your reports and the seller’s earnings.</p>}
      </div>
    </Sheet>
  );
}
