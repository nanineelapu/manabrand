import { queryProducts, type ProductQuery } from "@/lib/data";

/**
 * The next batch of products for a listing page ("load more as you scroll"). The page itself sends the first 12; the browser asks here for the rest,
 * one batch at a time. The query comes from the browser, so only known fields are accepted, with the right types and limits.
 */
export const dynamic = "force-dynamic";

const str = (v: unknown, max = 80) => (typeof v === "string" && v.length <= max ? v : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length <= 60).slice(0, 20) : undefined);

function clean(raw: unknown): ProductQuery {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    category: str(o.category), group: str(o.group), sub: str(o.sub), q: str(o.q, 120), sort: str(o.sort, 30),
    min: num(o.min), max: num(o.max), sizes: strs(o.sizes), colors: strs(o.colors), sellers: strs(o.sellers),
    rating: num(o.rating), discount: num(o.discount), collection: str(o.collection), badge: str(o.badge, 20),
  };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const page = Math.min(500, Math.max(1, Math.floor(Number(url.searchParams.get("page")) || 1)));
  let raw: unknown = {};
  try { raw = JSON.parse(url.searchParams.get("query") ?? "{}"); } catch { /* bad JSON → treated as no filters */ }
  try {
    const r = await queryProducts({ ...clean(raw), page, pageSize: 12, facets: false });
    return Response.json({ items: r.items, pages: r.pages }, { headers: { "Cache-Control": "public, max-age=120, s-maxage=600, stale-while-revalidate=3600" } });
  } catch {
    return Response.json({ items: [], pages: 0, error: true }, { status: 500 });
  }
}
