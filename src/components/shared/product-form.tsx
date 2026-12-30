"use client";

/* Local blob: previews of just-picked files can't go through next/image. */
/* eslint-disable @next/next/no-img-element */
import { catTitle } from "@/lib/fashion";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ADD_VARIANT_EVENT } from "@/components/shared/add-variant-button";
import { listUrl } from "@/components/shared/list-memory";
import { ImagePlus, Palette, Plus, Star, Trash2, X } from "lucide-react";
import { ProductImage } from "@/components/brand/product-image";
import { Panel } from "@/components/shared/blocks";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/ui/display";
import { Field, Input, Select, Switch, Textarea, acceptSuggestion } from "@/components/ui/form";
import { addProductImages, removeProduct, removeProductImage, saveProduct } from "@/lib/actions/manage";
import { fileExt, uploadPublicImage, validateImage } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { toast } from "@/lib/stores";
import { stockGrid } from "@/lib/stock";
import { cn, discountPct } from "@/lib/utils";
import type { Category, Product, ProductColor } from "@/types";

const SIZE_PRESETS: Record<string, string[]> = {
  Apparel: ["XS", "S", "M", "L", "XL", "XXL"], Jeans: ["28", "30", "32", "34", "36"], Footwear: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10"], "Free size": ["Free Size"], Storage: ["128GB", "256GB", "512GB"], Volume: ["30ml", "50ml", "100ml"], Pack: ["250g", "500g", "1kg"], Other: ["Standard", "One Size"],
};
const OPTION_LABEL: Record<string, string> = { Jeans: "Waist", Storage: "Storage", Volume: "Volume", Pack: "Pack" };
/** "S, M, L" → "Size", "128GB" → "Storage" … shown above the size picker on the product page. */
const labelFor = (sizes: string[]) => {
  const g = Object.entries(SIZE_PRESETS).find(([, list]) => sizes.length > 0 && sizes.every((s) => list.includes(s)));
  return (g && OPTION_LABEL[g[0]]) || "Size";
};
/** First `max` characters of `text`, ending on a whole word. */
/** Suggested name for a variant: "Product name – Colour". */
const variantSuggestion = (productName: string, colour: string) => {
  const n = productName.trim();
  return n ? (colour ? `${n} – ${colour}` : n) : "";
};
const clip = (text: string, max: number) => {
  const t = text.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:–-]+$/, "");
};
const MAX_PHOTOS_PER_COLOR = 4;
const MAX_PHOTOS = 24;
type NewPhoto = { key: string; file: File; preview: string; colorName?: string };
type UrlPhoto = { key: string; url: string; colorName?: string };
const pc = (name: string, hex: string): ProductColor => ({ name, hex, images: [], imageIds: [] });
const COLOR_PRESETS: Record<string, ProductColor[]> = {
  jeans: [pc("Black", "#1f1f22"), pc("Dark Blue", "#1e2d4a"), pc("Mid Blue", "#4a6fa5"), pc("Light Blue", "#7fa6d1"), pc("Grey", "#6b6e73"), pc("Ice Blue", "#a3c1d9"), pc("Charcoal", "#45464a"), pc("White", "#f3f0ea"), pc("Khaki", "#a89070"), pc("Olive", "#5c5c32")],
  shirt: [pc("White", "#f3f0ea"), pc("Light Blue", "#7fa6d1"), pc("Navy", "#1e2d4a"), pc("Black", "#1f1f22"), pc("Pink", "#d9a0a0"), pc("Sage Green", "#8ba88c"), pc("Lavender", "#9b8ec4"), pc("Cream", "#eee3d0"), pc("Sky Blue", "#a8c8e8"), pc("Olive", "#5c5c32"), pc("Charcoal", "#45464a"), pc("Maroon", "#7d2335")],
  tee: [pc("Black", "#1f1f22"), pc("White", "#f3f0ea"), pc("Navy", "#1e2d4a"), pc("Grey Melange", "#b0b0b0"), pc("Olive", "#5c5c32"), pc("Charcoal", "#45464a"), pc("Dusty Pink", "#c98a8a"), pc("Mustard", "#c9952b"), pc("Teal", "#2a7f84"), pc("Maroon", "#7d2335"), pc("Cream", "#eee3d0"), pc("Sky Blue", "#7fa6d1")],
  kurta: [pc("Vermilion", "#cc4a33"), pc("Indigo", "#34478f"), pc("Marigold", "#e09a1f"), pc("Teal", "#2a7f84"), pc("Ivory", "#eee3d0"), pc("Maroon", "#7d2335"), pc("Forest", "#2f6b4f"), pc("Dusty Rose", "#c98a8a"), pc("Gold", "#d4a94f"), pc("Royal Blue", "#2a5db0"), pc("Plum", "#6e3a5c"), pc("Peach", "#e8b89d")],
  saree: [pc("Red", "#c0392b"), pc("Maroon", "#7d2335"), pc("Navy", "#1e2d4a"), pc("Gold", "#d4a94f"), pc("Emerald", "#0f6b52"), pc("Ivory", "#eee3d0"), pc("Magenta", "#b03a7a"), pc("Royal Blue", "#2a5db0"), pc("Plum", "#6e3a5c"), pc("Peach", "#e8b89d"), pc("Teal", "#2a7f84"), pc("Pink", "#d9a0a0")],
  dress: [pc("Black", "#1f1f22"), pc("White", "#f3f0ea"), pc("Red", "#c0392b"), pc("Navy", "#1e2d4a"), pc("Dusty Rose", "#c98a8a"), pc("Emerald", "#0f6b52"), pc("Floral", "#d9a0a0"), pc("Lavender", "#9b8ec4"), pc("Cream", "#eee3d0"), pc("Wine", "#722f37"), pc("Sage", "#8ba88c"), pc("Blush Pink", "#e8b8b8")],
  sneaker: [pc("White", "#f3f0ea"), pc("Black", "#1f1f22"), pc("Grey", "#7b8089"), pc("Navy", "#1e2d4a"), pc("Olive", "#5c5c32"), pc("Tan", "#a8764a"), pc("Red", "#c0392b"), pc("Blue", "#2a5db0")],
};
const DEFAULT_SWATCHES = [pc("Black", "#1f1f22"), pc("White", "#f3f0ea"), pc("Navy", "#1e2d4a"), pc("Grey", "#6b6e73"), pc("Olive", "#5c5c32"), pc("Cream", "#eee3d0"), pc("Maroon", "#7d2335"), pc("Teal", "#2a7f84")];
const getSwatches = (catSlug: string, categories: Category[]) => {
  const photo = categories.find((c) => c.slug === catSlug)?.photo;
  return (photo && COLOR_PRESETS[photo]) ?? DEFAULT_SWATCHES;
};

export function ProductForm({
  product, categories, subcategories, base, role, sellers, sellerId, canPublish = false,
}: { product?: Product; categories: Category[]; subcategories: Record<string, string[]>; base: string; role: "admin" | "seller"; sellers?: { id: string; name: string }[]; sellerId?: string; canPublish?: boolean }) {
  const router = useRouter();
  const [v, setV] = useState({
    name: product?.name ?? "", cat: product?.categorySlug ?? "", sub: product?.subcategory ?? "", description: product?.description ?? "", seoTitle: product?.seoTitle ?? "", seoDescription: product?.seoDescription ?? "", fabric: product?.fabric ?? "",
    price: product?.price?.toString() ?? "", mrp: product?.mrp?.toString() ?? "", gst: "5", live: product ? product.status === "active" : false,
    seller: product?.sellerId ?? sellers?.[0]?.id ?? "", featured: product?.badges.includes("bestseller") ?? false, unisex: product?.tags?.includes("unisex") ?? false,
  });
  const swatches = getSwatches(v.cat, categories);
  const [colors, setColors] = useState<ProductColor[]>(product?.colors ?? [swatches[0]]);
  const [sizes, setSizes] = useState<string[]>(product?.sizes ?? []);
  // stock is kept per colour AND size: stock[colour][size]
  const [stock, setStock] = useState<Record<string, Record<string, string>>>(() => product
    ? Object.fromEntries(Object.entries(stockGrid(product)).map(([c, bySize]) => [c, Object.fromEntries(Object.entries(bySize).map(([sz, n]) => [sz, String(n)]))]))
    : {});
  const setCell = (color: string, size: string, val: string) => setStock((st) => ({ ...st, [color]: { ...st[color], [size]: val.replace(/\D/g, "") } }));
  const rowTotal = (color: string) => sizes.reduce((a, sz) => a + (Number(stock[color]?.[sz]) || 0), 0);
  // photos: per-color saved ones + fresh files + url photos
  const [saved, setSaved] = useState<{ id: string; url: string; colorName?: string }[]>(() => {
    if (!product) return [];
    const rows: { id: string; url: string; colorName?: string }[] = [];
    for (const col of product.colors) {
      for (let i = 0; i < col.images.length; i++) {
        const id = col.imageIds[i];
        if (id) rows.push({ id, url: col.images[i], colorName: col.name === "Standard" ? undefined : col.name });
      }
    }
    if (!rows.length) {
      for (let i = 0; i < product.images.length; i++) {
        const id = product.imageIds?.[i];
        if (id) rows.push({ id, url: product.images[i] });
      }
    }
    return rows;
  });
  const [removed, setRemoved] = useState<string[]>([]);
  const [fresh, setFresh] = useState<NewPhoto[]>([]);
  const [urlPhotos, setUrlPhotos] = useState<UrlPhoto[]>([]);
  const [urlInput, setUrlInput] = useState("");
  const [photoColor, setPhotoColor] = useState<string | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoCount = saved.length + fresh.length + urlPhotos.length;
  const [customColor, setCustomColor] = useState({ name: "", hex: "#888888", open: false });
  const [composer, setComposer] = useState(false);
  const composerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const open = () => { setComposer(true); setTimeout(() => composerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 60); };
    window.addEventListener(ADD_VARIANT_EVENT, open);
    return () => window.removeEventListener(ADD_VARIANT_EVENT, open);
  }, []);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof v, val: string | boolean) => { setV((p) => ({ ...p, [k]: val })); setErrs((e) => ({ ...e, [k]: "" })); };

  const price = Number(v.price) || 0, mrp = Number(v.mrp) || 0;
  const subs = subcategories[v.cat] ?? [];
  const sil = categories.find((c) => c.slug === v.cat)?.photo ?? "dress";
  const totalStock = useMemo(() => colors.reduce((a, c) => a + sizes.reduce((x, sz) => x + (Number(stock[c.name]?.[sz]) || 0), 0), 0), [colors, sizes, stock]);

  const toggleSize = (s: string) => setSizes((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]));
  const addColor = (c: ProductColor) => !colors.some((x) => x.name === c.name) && setColors([...colors, c]);

  const colorPhotoCount = (cn: string | undefined) => saved.filter((p) => p.colorName === cn).length + fresh.filter((p) => p.colorName === cn).length + urlPhotos.filter((p) => p.colorName === cn).length;
  const pick = (files: FileList | null) => {
    if (!files) return;
    const limit = colors.length > 1 && photoColor ? MAX_PHOTOS_PER_COLOR : MAX_PHOTOS;
    const current = colors.length > 1 && photoColor ? colorPhotoCount(photoColor) : photoCount;
    const room = limit - current; const add: NewPhoto[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      const bad = validateImage(file); if (bad) { toast.error(bad); continue; }
      add.push({ key: crypto.randomUUID(), file, preview: URL.createObjectURL(file), colorName: photoColor });
    }
    if (files.length > room) toast.info(`Only ${limit} photos${photoColor ? ` per variant` : ` per product`}`);
    setFresh((l) => [...l, ...add]);
    if (fileRef.current) fileRef.current.value = "";
  };
  const addVariant = (c: ProductColor, files: NewPhoto[], urls: string[], stockRow: Record<string, string>) => {
    setColors((l) => [...l, c]);
    setStock((st) => ({ ...st, [c.name]: stockRow }));
    setFresh((l) => [...l, ...files]);
    setUrlPhotos((l) => [...l, ...urls.map((url) => ({ key: crypto.randomUUID(), url, colorName: c.name }))]);
    setComposer(false);
    toast.success(`${c.name} variant added — press Save to publish it`);
  };
  const assignFresh = (key: string, name: string) => {
    if (colorPhotoCount(name) >= MAX_PHOTOS_PER_COLOR) { toast.info(`${name} already has ${MAX_PHOTOS_PER_COLOR} photos`); return; }
    setFresh((l) => l.map((x) => (x.key === key ? { ...x, colorName: name } : x)));
  };
  const assignUrl = (key: string, name: string) => {
    if (colorPhotoCount(name) >= MAX_PHOTOS_PER_COLOR) { toast.info(`${name} already has ${MAX_PHOTOS_PER_COLOR} photos`); return; }
    setUrlPhotos((l) => l.map((x) => (x.key === key ? { ...x, colorName: name } : x)));
  };
  const dropSaved = (id: string) => { setSaved((l) => l.filter((x) => x.id !== id)); setRemoved((l) => [...l, id]); };
  const dropFresh = (key: string) => setFresh((l) => { const f = l.find((x) => x.key === key); if (f) URL.revokeObjectURL(f.preview); return l.filter((x) => x.key !== key); });
  const addUrl = () => {
    const u = urlInput.trim();
    if (!u) return;
    try { new URL(u); } catch { toast.error("Enter a valid URL"); return; }
    if (colors.length > 1 && photoColor) {
      if (colorPhotoCount(photoColor) >= MAX_PHOTOS_PER_COLOR) { toast.info(`Only ${MAX_PHOTOS_PER_COLOR} photos per variant`); return; }
    } else if (photoCount >= MAX_PHOTOS) { toast.info(`Only ${MAX_PHOTOS} photos per product`); return; }
    setUrlPhotos((l) => [...l, { key: crypto.randomUUID(), url: u, colorName: photoColor }]);
    setUrlInput("");
  };
  const dropUrl = (key: string) => setUrlPhotos((l) => l.filter((x) => x.key !== key));

  const submit = async (publish: boolean) => {
    const er: Record<string, string> = {};
    if (v.name.trim().length < 3) er.name = "Give your product a clear name";
    if (!v.cat) er.cat = "Choose a category";
    if (v.description.trim().length < 20) er.description = "Describe the product in at least 20 characters";
    if (!(price > 0)) er.price = "Enter a selling price";
    if (mrp < price) er.mrp = "MRP must be at least the selling price";
    if (!sizes.length) er.sizes = "Select at least one size";
    if (colors.length === 0) er.colors = "Add at least one colour";
    setErrs(er);
    if (Object.keys(er).length) { toast.error("Please fix the highlighted fields"); document.querySelector("[aria-invalid=true]")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    setSaving(true);
    const done = () => { toast.success(publish ? (role === "seller" && !canPublish ? "Submitted for review — we’ll approve within 24h" : "Product published") : "Draft saved"); router.push(listUrl(`${base}/products`)); router.refresh(); };
    if (!isSupabaseConfigured()) { await new Promise((r) => setTimeout(r, 600)); done(); return; } // demo mode keeps the old behaviour
    try {
      const res = await saveProduct({
        id: product?.id, name: v.name, categorySlug: v.cat, subcategory: v.sub || undefined, description: v.description, seoTitle: v.seoTitle, seoDescription: v.seoDescription, material: v.fabric, price, mrp,
        optionLabel: product?.optionLabel && product.sizes.length && sizes.every((s) => product.sizes.includes(s)) ? product.optionLabel : labelFor(sizes),
        colors, options: colors.flatMap((c) => sizes.map((sz) => ({ color: c.name, value: sz, stock: Number(stock[c.name]?.[sz]) || 0 }))), publish, sellerId: role === "admin" ? v.seller : sellerId, featured: role === "admin" ? v.featured : undefined, unisex: role === "admin" ? v.unisex : undefined,
      });
      if (!res.ok) { toast.error(res.error ?? "Couldn’t save the product"); setSaving(false); return; }
      // photos go straight from the browser to Storage (folder = owning store), then get attached to the product
      const owner = role === "admin" ? v.seller : sellerId;
      const byColor = new Map<string | undefined, string[]>();
      if (fresh.length && owner) {
        for (const f of fresh) {
          try {
            const url = await uploadPublicImage("product-images", `${owner}/${res.id}/${crypto.randomUUID()}.${fileExt(f.file)}`, f.file);
            if (!byColor.has(f.colorName)) byColor.set(f.colorName, []);
            byColor.get(f.colorName)!.push(url);
          } catch { toast.error("Photo upload failed — try using a URL instead"); }
        }
      }
      for (const u of urlPhotos) {
        if (!byColor.has(u.colorName)) byColor.set(u.colorName, []);
        byColor.get(u.colorName)!.push(u.url);
      }
      for (const [colorName, urls] of byColor) {
        if (urls.length) {
          const att = await addProductImages(res.id, urls, colorName);
          if (!att.ok) toast.error(att.error ?? "Product saved, but photos couldn’t be attached");
        }
      }
      for (const id of removed) await removeProductImage(id);
      done();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again."); setSaving(false); }
  };

  const archive = async () => {
    if (!product) return;
    if (!isSupabaseConfigured()) { toast.info("Product archived (demo)"); router.push(listUrl(`${base}/products`)); return; }
    if (!window.confirm("Archive this product? It will disappear from the store.")) return;
    const r = await removeProduct(product.id);
    if (!r.ok) { toast.error(r.error ?? "Couldn’t archive"); return; }
    toast.success(r.archived ? "Product archived (it has past orders)" : "Product deleted"); router.push(listUrl(`${base}/products`)); router.refresh();
  };

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); submit(v.live); }} className="grid gap-5 xl:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        <Panel title="Basic information">
          <div className="space-y-4">
            <Field label="Product name" htmlFor="pn" error={errs.name}><Input id="pn" value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Cotton Block-print Kurta" tabFill invalid={!!errs.name} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category" htmlFor="pc" error={errs.cat}><Select id="pc" value={v.cat} onChange={(e) => { set("cat", e.target.value); set("sub", ""); }} invalid={!!errs.cat}><option value="">Select category</option>{categories.map((c) => <option key={c.slug} value={c.slug}>{catTitle(c.slug, c.name)}</option>)}</Select></Field>
              <Field label="Sub-category" htmlFor="ps" optional><Select id="ps" value={v.sub} onChange={(e) => set("sub", e.target.value)} disabled={!subs.length}><option value="">Select</option>{subs.map((s) => <option key={s}>{s}</option>)}</Select></Field>
            </div>
            <Field label="Description" htmlFor="pd" error={errs.description} hint={`${v.description.length}/600 characters`}><Textarea id="pd" rows={4} maxLength={600} value={v.description} onChange={(e) => set("description", e.target.value)} invalid={!!errs.description} placeholder="Fit, feel, occasion, what makes it special…" /></Field>
            <div className="rounded-ctl border border-line p-4">
              <p className="text-[13px] font-semibold">Search appearance (SEO)</p>
              <p className="mt-0.5 text-xs text-muted">How this product looks on Google. Leave empty to use the product name and description.</p>
              <div className="mt-3 space-y-3">
                <Field label="Page title" htmlFor="seo-t" hint={`${v.seoTitle.length}/70 characters${!v.seoTitle && v.name ? " · press Tab to use the suggestion" : ""}`}><Input id="seo-t" maxLength={70} value={v.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} placeholder={v.name || "Product name"} tabFill={clip(v.name, 70)} /></Field>
                <Field label="Page description" htmlFor="seo-d" hint={`${v.seoDescription.length}/170 characters${!v.seoDescription && v.description.trim() ? " · press Tab to use the suggestion" : ""}`}><Textarea id="seo-d" rows={3} maxLength={170} value={v.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} placeholder={clip(v.description, 160)} tabFill={clip(v.description, 160)} /></Field>
                <div className="rounded-lg bg-bg-subtle p-3 text-sm"><p className="truncate font-medium text-[#1a0dab]">{v.seoTitle || v.name || "Product name"} · ManaBrand</p><p className="truncate text-xs text-success">manabrand.vercel.app › product</p><p className="line-clamp-2 text-[13px] text-muted">{v.seoDescription || v.description || "Description appears here."}</p></div>
              </div>
            </div>
            <Field label="Fabric & care" htmlFor="pf" optional><Input id="pf" value={v.fabric} onChange={(e) => set("fabric", e.target.value)} placeholder="100% handloom cotton · Machine wash cold" tabFill /></Field>
          </div>
        </Panel>

        <Panel title="Variant photos" action={<span className="text-xs text-muted">{photoCount} photos</span>}>
          {colors.length > 1 ? (
            <div className="space-y-5">
              {colors.map((col) => {
                const cSaved = saved.filter((p) => p.colorName === col.name);
                const cFresh = fresh.filter((p) => p.colorName === col.name);
                const cUrl = urlPhotos.filter((p) => p.colorName === col.name);
                const cCount = cSaved.length + cFresh.length + cUrl.length;
                const isFirst = colors[0].name === col.name;
                return (
                  <div key={col.name} className="rounded-ctl border border-line bg-bg p-3">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="size-5 rounded-full border border-black/10" style={{ background: col.hex }} />
                      <span className="text-sm font-semibold">{col.name}</span>
                      <span className="ml-auto text-xs text-muted">{cCount}/{MAX_PHOTOS_PER_COLOR}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2 sm:gap-3">
                      {cSaved.map((p, i) => (
                        <div key={p.id} className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-line">
                          <ProductImage photo={sil} src={p.url} rounded={false} sizes="160px" />
                          {isFirst && i === 0 && <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 bg-ink px-1.5 py-0.5 text-[9px] font-semibold text-white"><Star className="size-2.5 fill-current" /> Cover</span>}
                          <button type="button" aria-label={`Remove photo`} onClick={() => dropSaved(p.id)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 opacity-100 shadow md:opacity-0 md:group-hover:opacity-100"><X className="size-3" /></button>
                        </div>
                      ))}
                      {cFresh.map((p) => (
                        <div key={p.key} className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-line">
                          <img src={p.preview} alt="" className="size-full object-cover" />
                          <span className="absolute bottom-1 left-1 bg-gold-500 px-1.5 py-0.5 text-[9px] font-semibold text-ink">New</span>
                          <button type="button" aria-label="Remove new photo" onClick={() => dropFresh(p.key)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 opacity-100 shadow md:opacity-0 md:group-hover:opacity-100"><X className="size-3" /></button>
                        </div>
                      ))}
                      {cUrl.map((p) => (
                        <div key={p.key} className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-line">
                          <img src={p.url} alt="" className="size-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = ""; }} />
                          <span className="absolute bottom-1 left-1 bg-primary px-1.5 py-0.5 text-[9px] font-semibold text-primary-fg">URL</span>
                          <button type="button" aria-label="Remove URL photo" onClick={() => dropUrl(p.key)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 opacity-100 shadow md:opacity-0 md:group-hover:opacity-100"><X className="size-3" /></button>
                        </div>
                      ))}
                      {cCount < MAX_PHOTOS_PER_COLOR && (
                        <button type="button" onClick={() => { setPhotoColor(col.name); fileRef.current?.click(); }} className="grid aspect-[3/4] place-items-center rounded-lg border-2 border-dashed border-line-strong text-muted transition-colors hover:bg-bg-subtle">
                          <span className="flex flex-col items-center gap-1 text-[11px] font-medium"><ImagePlus className="size-5" />Add</span>
                        </button>
                      )}
                    </div>
                    {cCount < MAX_PHOTOS_PER_COLOR && (
                      <div className="mt-2 flex gap-2">
                        <Input value={photoColor === col.name ? urlInput : ""} onFocus={() => setPhotoColor(col.name)} onChange={(e) => { setPhotoColor(col.name); setUrlInput(e.target.value); }} placeholder="Paste image URL" className="flex-1 h-8 text-xs" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setPhotoColor(col.name); addUrl(); } }} />
                        <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => { setPhotoColor(col.name); addUrl(); }} disabled={cCount >= MAX_PHOTOS_PER_COLOR}>Add URL</Button>
                      </div>
                    )}
                  </div>
                );
              })}
              {(() => {
                const names = new Set(colors.map((c) => c.name));
                const free = (n?: string) => !n || !names.has(n);
                const uSaved = saved.filter((p) => free(p.colorName));
                const uFresh = fresh.filter((p) => free(p.colorName));
                const uUrl = urlPhotos.filter((p) => free(p.colorName));
                if (!uSaved.length && !uFresh.length && !uUrl.length) return null;
                const assign = (onPick: (name: string) => void) => (
                  <select aria-label="Move to variant" defaultValue="" onChange={(e) => { if (e.target.value) onPick(e.target.value); }} className="mt-1 h-7 w-full rounded-md border border-line-strong bg-card px-1 text-[11px]">
                    <option value="">Move to…</option>
                    {colors.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                );
                return (
                  <div className="rounded-ctl border border-dashed border-line-strong bg-bg p-3">
                    <p className="text-sm font-semibold">Shared photos</p>
                    <p className="mb-2 text-xs text-muted">Not tied to a variant — shown for any variant that has no photos of its own. New ones can be moved into a variant.</p>
                    <div className="grid grid-cols-4 gap-2 sm:gap-3">
                      {uSaved.map((p) => (
                        <div key={p.id} className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-line">
                          <ProductImage photo={sil} src={p.url} rounded={false} sizes="160px" />
                          <button type="button" aria-label="Remove photo" onClick={() => dropSaved(p.id)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 opacity-100 shadow md:opacity-0 md:group-hover:opacity-100"><X className="size-3" /></button>
                        </div>
                      ))}
                      {uFresh.map((p) => (
                        <div key={p.key}>
                          <div className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-line">
                            <img src={p.preview} alt="" className="size-full object-cover" />
                            <span className="absolute bottom-1 left-1 bg-gold-500 px-1.5 py-0.5 text-[9px] font-semibold text-ink">New</span>
                            <button type="button" aria-label="Remove new photo" onClick={() => dropFresh(p.key)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 opacity-100 shadow md:opacity-0 md:group-hover:opacity-100"><X className="size-3" /></button>
                          </div>
                          {assign((n) => assignFresh(p.key, n))}
                        </div>
                      ))}
                      {uUrl.map((p) => (
                        <div key={p.key}>
                          <div className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-line">
                            <img src={p.url} alt="" className="size-full object-cover" />
                            <span className="absolute bottom-1 left-1 bg-primary px-1.5 py-0.5 text-[9px] font-semibold text-primary-fg">URL</span>
                            <button type="button" aria-label="Remove URL photo" onClick={() => dropUrl(p.key)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 opacity-100 shadow md:opacity-0 md:group-hover:opacity-100"><X className="size-3" /></button>
                          </div>
                          {assign((n) => assignUrl(p.key, n))}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
              <p className="text-xs text-muted">Each variant can have up to {MAX_PHOTOS_PER_COLOR} photos. The first variant's first photo is the cover.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {saved.map((p, i) => (
                  <div key={p.id} className="group relative aspect-[3/4] overflow-hidden border border-line">
                    <ProductImage photo={sil} src={p.url} rounded={false} sizes="160px" />
                    {i === 0 && <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 bg-ink px-2 py-0.5 text-[10px] font-semibold text-white"><Star className="size-3 fill-current" /> Cover</span>}
                    <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => dropSaved(p.id)} className="absolute right-1.5 top-1.5 grid size-7 place-items-center bg-white/90 opacity-100 shadow md:opacity-0 md:group-hover:opacity-100"><X className="size-3.5" /></button>
                  </div>
                ))}
                {fresh.map((p, i) => (
                  <div key={p.key} className="group relative aspect-[3/4] overflow-hidden border border-line">
                    <img src={p.preview} alt="" className="size-full object-cover" />
                    {saved.length + i === 0 && <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 bg-ink px-2 py-0.5 text-[10px] font-semibold text-white"><Star className="size-3 fill-current" /> Cover</span>}
                    <button type="button" aria-label="Remove new photo" onClick={() => dropFresh(p.key)} className="absolute right-1.5 top-1.5 grid size-7 place-items-center bg-white/90 opacity-100 shadow md:opacity-0 md:group-hover:opacity-100"><X className="size-3.5" /></button>
                  </div>
                ))}
                {urlPhotos.map((p, i) => (
                  <div key={p.key} className="group relative aspect-[3/4] overflow-hidden border border-line">
                    <img src={p.url} alt="" className="size-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = ""; }} />
                    {saved.length + fresh.length + i === 0 && <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 bg-ink px-2 py-0.5 text-[10px] font-semibold text-white"><Star className="size-3 fill-current" /> Cover</span>}
                    <button type="button" aria-label="Remove URL photo" onClick={() => dropUrl(p.key)} className="absolute right-1.5 top-1.5 grid size-7 place-items-center bg-white/90 opacity-100 shadow md:opacity-0 md:group-hover:opacity-100"><X className="size-3.5" /></button>
                  </div>
                ))}
                {photoCount < MAX_PHOTOS && (
                  <button type="button" onClick={() => fileRef.current?.click()} className="grid aspect-[3/4] place-items-center border-2 border-dashed border-line-strong text-muted transition-colors hover:bg-bg-subtle">
                    <span className="flex flex-col items-center gap-1.5 text-xs font-medium"><ImagePlus className="size-6" />Add photo</span>
                  </button>
                )}
              </div>
              <div className="mt-3 flex gap-2">
                <Input value={urlInput} onChange={(e) => setUrlInput(e.target.value)} placeholder="Paste image URL (https://…)" className="flex-1" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }} />
                <Button type="button" variant="outline" size="sm" onClick={addUrl} disabled={photoCount >= MAX_PHOTOS}>Add URL</Button>
              </div>
              <p className="mt-2 text-xs text-muted">Upload files or paste image URLs — both work. The first photo is the cover.</p>
            </>
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" aria-label="Choose product photos" onChange={(e) => pick(e.target.files)} />
        </Panel>

        <Panel title="Pricing">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Selling price (₹)" htmlFor="pp" error={errs.price}><Input id="pp" inputMode="numeric" value={v.price} onChange={(e) => set("price", e.target.value.replace(/\D/g, ""))} invalid={!!errs.price} /></Field>
            <Field label="MRP (₹)" htmlFor="pm" error={errs.mrp}><Input id="pm" inputMode="numeric" value={v.mrp} onChange={(e) => set("mrp", e.target.value.replace(/\D/g, ""))} invalid={!!errs.mrp} /></Field>
            <Field label="GST" htmlFor="pg"><Select id="pg" value={v.gst} onChange={(e) => set("gst", e.target.value)}><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option></Select></Field>
          </div>
          {price > 0 && mrp >= price && <p className="mt-3 rounded-ctl bg-success-bg px-3.5 py-2.5 text-[13px] text-success">Customers see <b>{discountPct(price, mrp)}% off</b>.{role === "seller" ? ` You’ll earn about ₹${Math.round(price * 0.88)} per sale after the 12% marketplace fee.` : ""}</p>}
        </Panel>

        {composer && (
          <div ref={composerRef} id="add-variant" className="scroll-mt-24">
            <Panel title="Add variant" action={<button type="button" onClick={() => setComposer(false)} className="text-xs font-medium text-muted hover:text-fg">Close</button>}>
              <VariantComposer productName={v.name} existing={colors.map((c) => c.name)} sizes={sizes} basePrice={price} baseMrp={mrp} swatches={swatches} onAdd={addVariant} onClose={() => setComposer(false)} />
            </Panel>
          </div>
        )}

        <Panel title="Variants & stock">
          <div className="space-y-6">
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[13px] font-medium">Colours {errs.colors && <span className="font-normal text-danger">— {errs.colors}</span>}</p>
                {!composer && <Button type="button" variant="outline" size="sm" className="h-8 rounded-full text-xs" onClick={() => { setComposer(true); setTimeout(() => composerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 60); }}><Plus className="size-3.5" /> Add variant</Button>}
              </div>
              <div className="flex flex-wrap gap-2">
                {colors.map((c) => <span key={c.name} className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong bg-card pl-2 pr-1 text-[13px]"><span className="size-5 rounded-full border border-black/10" style={{ background: c.hex }} />{c.name}<button type="button" aria-label={`Remove ${c.name}`} onClick={() => setColors(colors.filter((x) => x.name !== c.name))} className="grid size-7 place-items-center rounded-full hover:bg-bg-subtle"><X className="size-3.5" /></button></span>)}
              </div>
              <div className="mt-3 flex flex-wrap gap-2" aria-label="Quick-add colours">
                {swatches.filter((s) => !colors.some((c) => c.name === s.name)).map((s) => <button type="button" key={s.name} onClick={() => addColor(s)} title={`Add ${s.name}`} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-line-strong pl-1.5 pr-3 text-xs text-muted hover:bg-bg-subtle"><span className="size-4 rounded-full border border-black/10" style={{ background: s.hex }} /><Plus className="size-3" />{s.name}</button>)}
                <button type="button" onClick={() => setCustomColor((c) => ({ ...c, open: !c.open }))} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-primary pl-2 pr-3 text-xs font-medium text-primary hover:bg-primary/5"><Palette className="size-3.5" /> Custom colour</button>
              </div>
              {customColor.open && (
                <div className="mt-3 flex flex-wrap items-end gap-3 rounded-ctl border border-line bg-bg-subtle p-3">
                  <Field label="Colour name" htmlFor="cc-name" className="flex-1"><Input id="cc-name" value={customColor.name} onChange={(e) => setCustomColor({ ...customColor, name: e.target.value })} placeholder="e.g. Sky Blue" tabFill /></Field>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="cc-hex" className="text-xs font-medium">Hex</label>
                    <div className="flex items-center gap-2">
                      <input id="cc-hex" type="color" value={customColor.hex} onChange={(e) => setCustomColor({ ...customColor, hex: e.target.value })} className="size-9 cursor-pointer rounded-lg border border-line-strong" />
                      <span className="text-xs text-muted tabular">{customColor.hex}</span>
                    </div>
                  </div>
                  <Button type="button" size="sm" onClick={() => { const name = customColor.name.trim(); if (!name) { toast.error("Give the colour a name"); return; } if (colors.some((c) => c.name === name)) { toast.error("That colour already exists"); return; } addColor(pc(name, customColor.hex)); setCustomColor({ name: "", hex: "#888888", open: false }); }}>Add</Button>
                </div>
              )}
              {colors.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-[13px] font-medium">Variant name, price &amp; listing <span className="font-normal text-muted">— blank = the product’s own name and price · press Tab on an empty box to fill it</span></p>
                  <div className="grid gap-2">
                    {colors.map((c, i) => (
                      <div key={c.name} className="space-y-2 rounded-ctl border border-line bg-bg px-3 py-2.5">
                        <div className="flex items-center gap-3">
                          <span className="size-5 shrink-0 rounded-full border border-black/10" style={{ background: c.hex }} />
                          <span className="w-24 shrink-0 truncate text-sm font-medium">{c.name}</span>
                          <input inputMode="numeric" aria-label={`Price for ${c.name}`} placeholder={v.price || "Price"} value={c.price ?? ""} onKeyDown={(e) => acceptSuggestion(e, v.price)} onChange={(e) => { const val = e.target.value.replace(/\D/g, ""); setColors(colors.map((x, j) => j === i ? { ...x, price: val ? Number(val) : undefined } : x)); }}
                            className="h-8 w-20 rounded-lg border border-line-strong bg-card px-2 text-right text-sm tabular focus:border-ring focus:outline-none" />
                          <input inputMode="numeric" aria-label={`MRP for ${c.name}`} placeholder={v.mrp || "MRP"} value={c.mrp ?? ""} onKeyDown={(e) => acceptSuggestion(e, v.mrp)} onChange={(e) => { const val = e.target.value.replace(/\D/g, ""); setColors(colors.map((x, j) => j === i ? { ...x, mrp: val ? Number(val) : undefined } : x)); }}
                            className="h-8 w-20 rounded-lg border border-line-strong bg-card px-2 text-right text-sm tabular focus:border-ring focus:outline-none" />
                        </div>
                        <input aria-label={`Product name for ${c.name}`} maxLength={120} placeholder={v.name ? `${v.name} (product name)` : "Name customers see for this variant"} value={c.title ?? ""}
                          onKeyDown={(e) => acceptSuggestion(e, variantSuggestion(v.name, c.name))}
                          onChange={(e) => setColors(colors.map((x, j) => j === i ? { ...x, title: e.target.value || undefined } : x))}
                          className="h-9 w-full rounded-lg border border-line-strong bg-card px-2.5 text-sm focus:border-ring focus:outline-none" />
                        {i === 0 ? (
                          <p className="text-xs text-muted">This is the product’s main card in the shop.</p>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0"><p className="text-[13px] font-medium">Show in shop listing</p><p className="text-xs text-muted">Its own card on the Men / Women / category pages, with this name, price and photo.</p></div>
                            <Switch label={`Show ${c.name} in the shop listing`} checked={!!c.listed} onChange={(on) => setColors(colors.map((x, j) => j === i ? { ...x, listed: on } : x))} />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <p className="mb-2 text-[13px] font-medium">Sizes {errs.sizes && <span className="font-normal text-danger">— {errs.sizes}</span>}</p>
              <div className="space-y-2.5">
                {Object.entries(SIZE_PRESETS).map(([g, list]) => (
                  <div key={g} className="flex flex-wrap items-center gap-2"><span className="w-20 text-xs text-muted">{g}</span>{list.map((s) => <button type="button" key={s} aria-pressed={sizes.includes(s)} onClick={() => toggleSize(s)} className={cn("h-9 min-w-10 rounded-full border px-3 text-[13px] font-medium", sizes.includes(s) ? "border-primary bg-primary text-primary-fg" : "border-line-strong bg-card hover:bg-bg-subtle")}>{s}</button>)}</div>
                ))}
              </div>
            </div>

            {sizes.length > 0 && colors.length > 0 && (
              <div>
                <p className="mb-1 flex items-center justify-between text-[13px] font-medium">Stock by colour and size <span className="font-normal text-muted">{totalStock} units total</span></p>
                <p className="mb-2 text-xs text-muted">Enter how many you have of each size in each colour. 0 or blank = sold out — customers still see that size crossed out, so they know it exists in another colour.</p>
                <div className="overflow-x-auto rounded-ctl border border-line">
                  <table className="w-full min-w-[420px] text-sm">
                    <thead>
                      <tr className="bg-bg-subtle text-xs text-muted">
                        <th scope="col" className="px-3 py-2 text-left font-medium">Colour</th>
                        {sizes.map((sz) => <th key={sz} scope="col" className="px-1.5 py-2 text-center font-semibold text-fg">{sz}</th>)}
                        <th scope="col" className="px-3 py-2 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {colors.map((c) => (
                        <tr key={c.name} className="border-t border-line">
                          <th scope="row" className="px-3 py-2 text-left font-medium"><span className="inline-flex items-center gap-2 whitespace-nowrap"><span className="size-4 rounded-full border border-black/10" style={{ background: c.hex }} />{c.name}</span></th>
                          {sizes.map((sz) => {
                            const none = !(Number(stock[c.name]?.[sz]) > 0);
                            return (
                              <td key={sz} className="px-1 py-1.5 text-center">
                                <input inputMode="numeric" aria-label={`Stock for ${c.name}, ${sz}`} value={stock[c.name]?.[sz] ?? ""} placeholder="0" onChange={(e) => setCell(c.name, sz, e.target.value)}
                                  className={cn("h-9 w-14 rounded-lg border px-1 text-center text-sm tabular focus:border-ring focus:outline-none", none ? "border-danger/30 bg-danger-bg/40" : "border-line-strong bg-card")} />
                              </td>
                            );
                          })}
                          <td className={cn("px-3 py-2 text-right tabular", rowTotal(c.name) === 0 ? "font-medium text-danger" : "text-muted")}>{rowTotal(c.name) === 0 ? "Sold out" : rowTotal(c.name)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {colors.length > 1 && (
                  <button type="button" onClick={() => setStock((st) => Object.fromEntries(colors.map((c) => [c.name, { ...(st[colors[0].name] ?? {}) }])))} className="mt-2 text-xs font-medium underline underline-offset-4">
                    Copy {colors[0].name}’s numbers to every colour
                  </button>
                )}
              </div>
            )}
          </div>
        </Panel>

        {role === "admin" && sellers && (
          <Panel title="Marketplace">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Seller" htmlFor="sl"><Select id="sl" value={v.seller} onChange={(e) => set("seller", e.target.value)}>{sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
              <div className="flex items-center justify-between rounded-ctl border border-line px-4 py-3"><div><p className="text-sm font-medium">Feature on homepage</p><p className="text-xs text-muted">Adds the Bestseller badge</p></div><Switch label="Feature" checked={v.featured} onChange={(b) => set("featured", b)} /></div>
              <div className="flex items-center justify-between rounded-ctl border border-line px-4 py-3"><div><p className="text-sm font-medium">Unisex — show in Men and Women</p><p className="text-xs text-muted">Also appears in the matching Women / Men category (e.g. men’s jeans show under women’s jeans)</p></div><Switch label="Unisex" checked={v.unisex} onChange={(b) => set("unisex", b)} /></div>
            </div>
          </Panel>
        )}

        {/* Sticky action bar — sits above the mobile tab bar */}
        <div className="sticky bottom-[calc(var(--tabbar-h)+10px+env(safe-area-inset-bottom))] z-10 flex items-center gap-3 rounded-card border border-line bg-card/95 p-3 shadow-pop backdrop-blur lg:bottom-4">
          <label className="mr-auto flex items-center gap-2.5 pl-1 text-sm font-medium"><Switch label="Publish" checked={v.live} onChange={(b) => set("live", b)} /><span className="hidden sm:inline">{v.live ? "Publish on save" : "Save as draft"}</span></label>
          <Button type="button" variant="outline" onClick={() => router.push(listUrl(`${base}/products`))}>Cancel</Button>
          <Button type="submit" loading={saving}>{product ? "Save changes" : role === "seller" ? (canPublish ? "Publish product" : "Submit for review") : "Create product"}</Button>
        </div>
      </div>

      {/* Live preview */}
      <aside className="hidden xl:block">
        <div className="sticky top-24 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Storefront preview</p>
          <div className="rounded-card border border-line bg-card p-3 shadow-card">
            <div className="aspect-[3/4] overflow-hidden rounded-ctl">{fresh[0] && saved.length === 0 ? <img src={fresh[0].preview} alt="" className="size-full object-cover" /> : urlPhotos[0] && saved.length === 0 && fresh.length === 0 ? <img src={urlPhotos[0].url} alt="" className="size-full object-cover" /> : <ProductImage photo={sil} src={saved[0]?.url} color={colors[0]?.hex ?? "#cc4a33"} />}</div>
            <div className="px-1 pb-1 pt-3"><p className="truncate text-[15px] font-medium">{v.name || "Product name"}</p><Price price={price || 0} mrp={mrp || undefined} className="mt-1" />
              <div className="mt-2 flex gap-1">{colors.map((c) => <span key={c.name} className="size-3.5 rounded-full border border-black/10" style={{ background: c.hex }} />)}</div></div>
          </div>
          {product && <Button type="button" variant="ghost" size="sm" className="text-danger hover:bg-danger-bg" onClick={archive}><Trash2 className="size-4" /> Archive product</Button>}
        </div>
      </aside>
    </form>
  );
}

/* ------------------------------ Add variant ------------------------------ */
function VariantComposer({ productName, existing, sizes, basePrice, baseMrp, swatches, onAdd, onClose }: {
  productName: string; existing: string[]; sizes: string[]; basePrice: number; baseMrp: number; swatches: ProductColor[];
  onAdd: (c: ProductColor, files: NewPhoto[], urls: string[], stockRow: Record<string, string>) => void; onClose: () => void;
}) {
  const [row, setRow] = useState<Record<string, string>>({});
  const [d, setD] = useState({ name: "", title: "", hex: "#888888", price: "", mrp: "", urlInput: "" });
  const [listed, setListed] = useState(false);
  const [files, setFiles] = useState<NewPhoto[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const count = files.length + urls.length;
  const upd = (k: keyof typeof d, val: string) => { setD((p) => ({ ...p, [k]: val })); setErr(""); };

  const pickFiles = (list: FileList | null) => {
    if (!list) return;
    const room = MAX_PHOTOS_PER_COLOR - count; const add: NewPhoto[] = [];
    for (const file of Array.from(list).slice(0, room)) {
      const bad = validateImage(file); if (bad) { toast.error(bad); continue; }
      add.push({ key: crypto.randomUUID(), file, preview: URL.createObjectURL(file) });
    }
    if (list.length > room) toast.info(`Only ${MAX_PHOTOS_PER_COLOR} photos per variant`);
    setFiles((l) => [...l, ...add]);
    if (fileRef.current) fileRef.current.value = "";
  };
  const addUrl = () => {
    const u = d.urlInput.trim();
    if (!u) return;
    try { new URL(u); } catch { toast.error("Enter a valid URL"); return; }
    if (count >= MAX_PHOTOS_PER_COLOR) { toast.info(`Only ${MAX_PHOTOS_PER_COLOR} photos per variant`); return; }
    setUrls((l) => [...l, u]);
    upd("urlInput", "");
  };
  const dropFile = (key: string) => setFiles((l) => { const f = l.find((x) => x.key === key); if (f) URL.revokeObjectURL(f.preview); return l.filter((x) => x.key !== key); });
  const cancel = () => { files.forEach((f) => URL.revokeObjectURL(f.preview)); onClose(); };

  const submit = () => {
    const name = d.name.trim();
    if (!name) { setErr("Give the variant a colour name"); return; }
    if (existing.some((n) => n.toLowerCase() === name.toLowerCase())) { setErr(`“${name}” already exists — pick a different name`); return; }
    if (existing.length >= 20) { setErr("A product can have up to 20 variants"); return; }
    const price = d.price ? Number(d.price) : undefined, mrp = d.mrp ? Number(d.mrp) : undefined;
    const ePrice = price ?? basePrice, eMrp = mrp ?? baseMrp;
    if (ePrice > 0 && eMrp > 0 && eMrp < ePrice) { setErr("MRP must be at least the selling price"); return; }
    const title = d.title.trim();
    onAdd({ name, hex: d.hex, images: [], imageIds: [], ...(title ? { title } : {}), ...(price ? { price } : {}), ...(mrp ? { mrp } : {}), ...(listed ? { listed: true } : {}) }, files.map((f) => ({ ...f, colorName: name })), urls, Object.fromEntries(sizes.map((sz) => [sz, row[sz] ?? ""])));
  };

  const quick = swatches.filter((s) => !existing.includes(s.name));
  return (
    <div className="space-y-4" onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}>
      {quick.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">Quick pick</p>
          <div className="flex flex-wrap gap-2">
            {quick.map((s) => (
              <button type="button" key={s.name} onClick={() => setD((p) => ({ ...p, name: s.name, hex: s.hex }))} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border pl-1.5 pr-3 text-xs hover:bg-bg-subtle", d.name === s.name ? "border-primary bg-bg-subtle font-medium" : "border-line-strong text-muted")}>
                <span className="size-4 rounded-full border border-black/10" style={{ background: s.hex }} />{s.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <Field label="Colour name" htmlFor="av-name"><Input id="av-name" value={d.name} onChange={(e) => upd("name", e.target.value)} placeholder="e.g. Royal Blue" maxLength={30} tabFill /></Field>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="av-hex" className="text-[13px] font-medium">Shade</label>
          <div className="flex h-11 items-center gap-2"><input id="av-hex" type="color" value={d.hex} onChange={(e) => upd("hex", e.target.value)} className="size-10 cursor-pointer rounded-lg border border-line-strong" /><span className="text-xs text-muted tabular">{d.hex}</span></div>
        </div>
      </div>

      <Field label="Product name for this variant" htmlFor="av-title" optional hint={`Customers see this name when they pick this colour.${productName ? " Blank = “" + productName + "”. Press Tab to use the suggestion." : ""}`}>
        <Input id="av-title" maxLength={120} value={d.title} onChange={(e) => upd("title", e.target.value)} placeholder={variantSuggestion(productName, d.name) || "e.g. Black Stripes Baggy Jeans"} tabFill={variantSuggestion(productName, d.name)} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Selling price (₹)" htmlFor="av-price" optional hint={basePrice ? `Blank = product price (₹${basePrice}) · press Tab to use it` : "Blank = product price"}><Input id="av-price" inputMode="numeric" value={d.price} onChange={(e) => upd("price", e.target.value.replace(/\D/g, ""))} placeholder={basePrice ? String(basePrice) : "Price"} tabFill={basePrice ? String(basePrice) : undefined} /></Field>
        <Field label="MRP (₹)" htmlFor="av-mrp" optional hint={baseMrp ? `Blank = product MRP (₹${baseMrp}) · press Tab to use it` : "Blank = product MRP"}><Input id="av-mrp" inputMode="numeric" value={d.mrp} onChange={(e) => upd("mrp", e.target.value.replace(/\D/g, ""))} placeholder={baseMrp ? String(baseMrp) : "MRP"} tabFill={baseMrp ? String(baseMrp) : undefined} /></Field>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-ctl border border-line bg-bg px-3 py-2.5">
        <div className="min-w-0"><p className="text-[13px] font-medium">Show in shop listing</p><p className="text-xs text-muted">Also show this variant as its own card on the Men / Women / category pages.</p></div>
        <Switch label="Show this variant in the shop listing" checked={listed} onChange={setListed} />
      </div>

      <div>
        <p className="mb-1.5 text-[13px] font-medium">Stock for this variant</p>
        {sizes.length > 0 ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {sizes.map((sz) => (
              <label key={sz} className="flex items-center gap-2 rounded-ctl border border-line bg-bg px-2.5 py-1.5"><span className="w-8 shrink-0 text-xs font-semibold">{sz}</span>
                <input inputMode="numeric" aria-label={`Stock for ${sz}`} value={row[sz] ?? ""} placeholder="0" onChange={(e) => setRow((r) => ({ ...r, [sz]: e.target.value.replace(/\D/g, "") }))} className="h-8 w-full min-w-0 rounded-lg border border-line-strong bg-card px-1.5 text-right text-sm tabular focus:border-ring focus:outline-none" />
              </label>
            ))}
          </div>
        ) : <p className="text-xs text-muted">Choose the sizes under “Variants &amp; stock” first, then you can enter stock here. Until then this variant starts sold out.</p>}
      </div>

      <div>
        <p className="mb-1.5 flex items-center justify-between text-[13px] font-medium">Photos for this variant <span className="font-normal text-muted">{count}/{MAX_PHOTOS_PER_COLOR}</span></p>
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {files.map((p) => (
            <div key={p.key} className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-line">
              <img src={p.preview} alt="" className="size-full object-cover" />
              <button type="button" aria-label="Remove photo" onClick={() => dropFile(p.key)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 shadow"><X className="size-3" /></button>
            </div>
          ))}
          {urls.map((u, i) => (
            <div key={u + i} className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-line">
              <img src={u} alt="" className="size-full object-cover" />
              <button type="button" aria-label="Remove photo" onClick={() => setUrls((l) => l.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 shadow"><X className="size-3" /></button>
            </div>
          ))}
          {count < MAX_PHOTOS_PER_COLOR && (
            <button type="button" onClick={() => fileRef.current?.click()} className="grid aspect-[3/4] place-items-center rounded-lg border-2 border-dashed border-line-strong text-muted transition-colors hover:bg-bg-subtle">
              <span className="flex flex-col items-center gap-1 text-[11px] font-medium"><ImagePlus className="size-5" />Add</span>
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" aria-label="Choose variant photos" onChange={(e) => pickFiles(e.target.files)} />
        <div className="mt-2 flex gap-2">
          <Input value={d.urlInput} onChange={(e) => upd("urlInput", e.target.value)} placeholder="Paste image URL (https://…)" className="h-9 flex-1 text-sm" onKeyDown={(e) => { if (e.key === "Enter") addUrl(); }} />
          <Button type="button" variant="outline" size="sm" onClick={addUrl} disabled={count >= MAX_PHOTOS_PER_COLOR}>Add URL</Button>
        </div>
      </div>

      {err && <p role="alert" className="text-[13px] font-medium text-danger">{err}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={cancel}>Cancel</Button>
        <Button type="button" onClick={submit}><Plus className="size-4" /> Add variant</Button>
      </div>
      <p className="text-xs text-muted">The variant is added to this form — press <b>Save changes</b> at the bottom to store it.</p>
    </div>
  );
}
