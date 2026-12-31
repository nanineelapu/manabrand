import { getStoreProductsLite } from "@/lib/data";

/**
 * The slim product list the bag, wishlist and search need (name, price, photo, stock). It used to be copied into EVERY page, which made each
 * page about 300 KB heavier and used up the free hosting allowance. Now a visitor's browser asks for it only when it is needed, and the CDN
 * keeps one copy for a few minutes. Admin edits clear the server-side copy at once (see clearDataCache).
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const products = await getStoreProductsLite();
  return Response.json(products, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" } });
}
