import { CategoriesManager } from "@/components/admin/categories-manager";
import { PageHeader } from "@/components/shared/blocks";
import { getCategories, getSubcategoryMap } from "@/lib/data";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const cats = await getCategories();
  return (
    <>
      <PageHeader title="Categories" subtitle="Organise the catalogue shoppers browse. Add stand-alone categories like Footwear, Home & Decor, Gifts or Bags to open the marketplace to new kinds of sellers." />
      <CategoriesManager categories={cats} subs={await getSubcategoryMap()} />
    </>
  );
}
