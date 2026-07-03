import { db } from "@/lib/db";
import { categorizeBatch } from "./claude";
import { parseJsonSafe } from "@/lib/utils";

export async function categorizeTransactions(statementId?: number) {
  const rules = await db.categoryRule.findMany({
    orderBy: { priority: "desc" },
    include: { category: true },
  });

  const where = {
    categoryId: null,
    ...(statementId ? { statementId } : {}),
  };

  const uncategorized = await db.transaction.findMany({ where });
  const updated: number[] = [];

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
        await db.transaction.update({
          where: { id: txn.id },
          data: { categoryId: rule.categoryId, categorySource: "keyword" },
        });
        updated.push(txn.id);
        break;
      }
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

    const BATCH_SIZE = 50;
    for (let i = 0; i < stillUncategorized.length; i += BATCH_SIZE) {
      const batch = stillUncategorized.slice(i, i + BATCH_SIZE).map((t) => ({
        id: t.id,
        description: t.description,
        amount: t.amount,
      }));

      try {
        const results = await categorizeBatch(batch, categoryNames);
        for (const r of results) {
          const categoryId = categoryMap.get(r.category);
          if (!categoryId) continue;

          const tags = parseJsonSafe<string[]>("[]", []);
          if (r.confidence < 0.7) tags.push("low-confidence");

          await db.transaction.update({
            where: { id: r.id },
            data: {
              categoryId,
              categorySource: "ai",
              tags: JSON.stringify(tags),
              extra: JSON.stringify({ ai_confidence: r.confidence }),
            },
          });
        }
      } catch (err) {
        console.error("AI categorization batch failed:", err);
      }
    }
  }

  return { keywordMatched: updated.length, aiProcessed: stillUncategorized.length };
}
