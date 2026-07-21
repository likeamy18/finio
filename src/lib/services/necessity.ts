import { db } from "@/lib/db";

// Fixed/recurring bills that are essentially always necessary spending.
// New transactions landing in one of these categories get necessity="essential"
// automatically; everything else is left for the user to tag themselves.
export const ESSENTIAL_CATEGORY_NAMES = new Set([
  "Utilities & Bills",
  "Rent",
  "Electricity",
  "Water & Gas",
  "Internet & Mobile",
  "Insurance",
]);

export async function getEssentialCategoryIds(): Promise<Set<number>> {
  const categories = await db.category.findMany({
    where: { name: { in: [...ESSENTIAL_CATEGORY_NAMES] } },
    select: { id: true },
  });
  return new Set(categories.map((c) => c.id));
}
