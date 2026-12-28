import { ListingView } from "@/components/store/listing-view";
import { parseListingParams } from "@/lib/listing";

import { newMeta, pageMeta } from "@/lib/seo";
export const metadata = pageMeta(newMeta());

export default async function NewPage({ searchParams }: PageProps<"/new">) {
  const sp = await searchParams;
  return (
    <ListingView title="New arrivals" subtitle="The latest arrivals from our sellers." basePath="/new"
      crumbs={[{ label: "Home", href: "/" }, { label: "New arrivals" }]}
      // Newest first. (Don't filter on the "new" badge: nothing in the admin ever sets it, so the page came up empty.)
      query={{ ...parseListingParams(sp), sort: parseListingParams(sp).sort ?? "new" }} searchParams={sp} hideSubFilter />
  );
}
