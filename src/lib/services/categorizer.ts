import { db } from "@/lib/db";
import { categorizeBatch } from "./claude";
import { parseJsonSafe } from "@/lib/utils";
import { getEssentialCategoryIds } from "./necessity";

export async function categorizeTransactions(statementId?: number) {
  const rules = await db.categoryRule.findMany({
    orderBy: { priority: "desc" },
    include: { category: true },
  });
  const essentialCategoryIds = await getEssentialCategoryIds();

  const where = {
    categoryId: null,
    ...(statementId ? { statementId } : {}),
  };

  const uncategorized = await db.transaction.findMany({ where });
  const updated: number[] = [];

  // Collect keyword matches grouped by categoryId, then batch with updateMany
  // instead of one UPDATE per transaction (avoids N+1 round-trips).
  const byCategoryId = new Map<number, number[]>();
  for (const txn of uncategorized) {
    for (const rule of rules) {
      // NFKC normalization converts full-width chars (ＵｂｅｒＥａｔ → UberEat, ｍｏｍｏ → momo)
      // before lowercasing so keywords match Cathay/other bank statement descriptions
      const desc = txn.description.normalize("NFKC").toLowerCase();
      const kw = rule.keyword.normalize("NFKC").toLowerCase();
      let matched = false;

      switch (rule.matchType) {
        case "contains":
          matched = desc.includes(kw);
          break;
        case "startswith":
          matched = desc.startsWith(kw);
          break;
        case "exact":
          matched = desc === kw;
          break;
        case "regex":
          try { matched = new RegExp(rule.keyword, "i").test(txn.description); } catch { matched = false; }
          break;
      }

      if (matched) {
        const ids = byCategoryId.get(rule.categoryId) ?? [];
        ids.push(txn.id);
        byCategoryId.set(rule.categoryId, ids);
        updated.push(txn.id);
        break;
      }
    }
  }

  for (const [categoryId, ids] of byCategoryId) {
    await db.transaction.updateMany({
      where: { id: { in: ids } },
      data: { categoryId, categorySource: "keyword" },
    });
    // Fixed-bill categories (rent, utilities, insurance, ...) are essential by
    // default; leave everything else for the user to tag themselves, and never
    // clobber a necessity they've already set.
    if (essentialCategoryIds.has(categoryId)) {
      await db.transaction.updateMany({
        where: { id: { in: ids }, necessity: null },
        data: { necessity: "essential" },
      });
    }
  }

  // AI batch categorization for remaining
  const stillUncategorized = await db.transaction.findMany({
    where: { ...where, id: { notIn: updated } },
  });

  if (stillUncategorized.length > 0) {
    const categories = await db.category.findMany({ select: { id: true, name: true } });
    const categoryNames = categories.map((c) => c.name);
    const categoryMap = new Map(categories.map((c) => [c.name, c.id]));
    // Preserve any tags/extra (e.g. parser-set foreignCurrency) already on each
    // transaction before AI writes its own fields.
    const txnTagMap = new Map(stillUncategorized.map((t) => [t.id, t.tags]));
    const txnExtraMap = new Map(stillUncategorized.map((t) => [t.id, t.extra]));
    const txnNecessityMap = new Map(stillUncategorized.map((t) => [t.id, t.necessity]));

    const BATCH_SIZE = 50;
    for (let i = 0; i < stillUncategorized.length; i += BATCH_SIZE) {
      const batch = stillUncategorized.slice(i, i + BATCH_SIZE).map((t) => ({
        id: t.id,
        description: t.description,
        amount: t.amount,
      }));

      try {
        const results = await categorizeBatch(batch, categoryNames);
        await Promise.all(results.map(async (r) => {
          const categoryId = categoryMap.get(r.category);
          if (!categoryId) return;
          const tags = parseJsonSafe<string[]>(txnTagMap.get(r.id) ?? "[]", []);
          if (r.confidence < 0.7) tags.push("low-confidence");
          const existingExtra = parseJsonSafe<Record<string, unknown>>(txnExtraMap.get(r.id) ?? "{}", {});
          const currentNecessity = txnNecessityMap.get(r.id);
          await db.transaction.update({
            where: { id: r.id },
            data: {
              categoryId,
              categorySource: "ai",
              tags: JSON.stringify(tags),
              extra: JSON.stringify({ ...existingExtra, ai_confidence: r.confidence }),
              ...(currentNecessity == null && essentialCategoryIds.has(categoryId) ? { necessity: "essential" } : {}),
            },
          });
        }));
      } catch (err) {
        console.error("AI categorization batch failed:", err);
      }
    }
  }

  // Fallback for whatever the AI step didn't reach (no API key, no credit,
  // request failure): a foreign-currency purchase — tagged by the PDF parser
  // via extra.foreignCurrency — almost always belongs under Travel even when
  // no keyword matches the (often transliterated) merchant name. A specific
  // wrong guess the user can correct beats sitting in Uncategorized forever,
  // and correcting it teaches an exact-match rule for next time.
  const stillUncategorizedAfterAi = await db.transaction.findMany({ where });
  const fxFallbackIds = stillUncategorizedAfterAi
    .filter((t) => !!parseJsonSafe<Record<string, unknown>>(t.extra ?? "{}", {}).foreignCurrency)
    .map((t) => t.id);

  if (fxFallbackIds.length > 0) {
    const travelCategory = await db.category.findFirst({ where: { name: "Travel" } });
    if (travelCategory) {
      await db.transaction.updateMany({
        where: { id: { in: fxFallbackIds } },
        data: { categoryId: travelCategory.id, categorySource: "fx-fallback" },
      });
    }
  }

  return { keywordMatched: updated.length, aiProcessed: stillUncategorized.length, fxFallback: fxFallbackIds.length };
}
