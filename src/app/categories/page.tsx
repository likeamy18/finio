import { db } from "@/lib/db";
import { CategoryTree } from "@/components/categories/CategoryTree";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const categories = await db.category.findMany({
    where: { parentId: null },
    orderBy: { sortOrder: "asc" },
    include: {
      children: { orderBy: { sortOrder: "asc" }, include: { rules: true, _count: { select: { transactions: true } } } },
      rules: true,
      _count: { select: { transactions: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Categories</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage spending categories and keyword auto-tagging rules.
        </p>
      </div>
      <CategoryTree categories={categories} />
    </div>
  );
}
