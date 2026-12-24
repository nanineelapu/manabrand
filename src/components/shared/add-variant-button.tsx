"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export const ADD_VARIANT_EVENT = "product-form:add-variant";

/** Lives in the page header (a server component); asks the product form below it to open its "Add variant" panel. */
export function AddVariantButton() {
  return (
    <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => window.dispatchEvent(new Event(ADD_VARIANT_EVENT))}>
      <Plus className="size-4" /> Add variant
    </Button>
  );
}
