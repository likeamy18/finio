import { db } from "@/lib/db";
import stringSimilarity from "string-similarity";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function deduplicateStatement(statementId: number) {
  const newTxns = await db.transaction.findMany({
    where: { statementId },
    include: { statement: { select: { sourceType: true } } },
  });

  if (newTxns.length === 0) return 0;

  // A match is only ever considered within a 2-day window (see dateDiffDays
  // below), so narrow the existing-transaction scan to that window instead of
  // pulling every non-duplicate transaction ever recorded — without this, the
  // query (and the O(n×m) similarity comparison below) scales with total
  // transaction history on every single upload, not with the size of the
  // statement actually being imported.
  const newDates = newTxns.map((t) => new Date(t.date).getTime());
  const windowMs = 2 * 24 * 60 * 60 * 1000;
  const rangeStart = new Date(Math.min(...newDates) - windowMs);
  const rangeEnd = new Date(Math.max(...newDates) + windowMs);

  const existingTxns = await db.transaction.findMany({
    where: {
      statementId: { not: statementId },
      isDuplicate: false,
      date: { gte: rangeStart, lte: rangeEnd },
    },
    include: { statement: { select: { sourceType: true } } },
  });

  let duplicatesFound = 0;
  // Track existings already claimed so a second newTxn can't overwrite the match.
  const claimedExistingIds = new Set<number>();

  for (const newTxn of newTxns) {
    const newDate = new Date(newTxn.date).getTime();
    const newNorm = normalize(newTxn.description);
    // Skip transactions whose descriptions reduce to nothing — compareTwoStrings("","") === 1.0
    // which would produce false positives for any same-date / same-amount pair.
    if (!newNorm) continue;

    for (const existing of existingTxns) {
      if (claimedExistingIds.has(existing.id)) continue;

      const existingDate = new Date(existing.date).getTime();
      const dateDiffDays = Math.abs(newDate - existingDate) / (1000 * 60 * 60 * 24);

      if (dateDiffDays > 2) continue;

      const amountDiff = Math.abs(newTxn.amount - existing.amount);
      const amountTolerance = Math.abs(existing.amount) * 0.01;
      if (amountDiff > amountTolerance) continue;

      const existingNorm = normalize(existing.description);
      if (!existingNorm) continue;

      const similarity = stringSimilarity.compareTwoStrings(newNorm, existingNorm);
      if (similarity < 0.75) continue;

      // Decide which is canonical: credit_card wins over expense_app
      const newIsCreditCard = newTxn.statement?.sourceType === "credit_card";
      const existingIsCreditCard = existing.statement?.sourceType === "credit_card";

      if (newIsCreditCard && !existingIsCreditCard) {
        // new wins, mark existing as duplicate
        claimedExistingIds.add(existing.id);
        await db.transaction.update({
          where: { id: existing.id },
          data: { isDuplicate: true, duplicateOfId: newTxn.id },
        });
      } else {
        // existing wins (or both same type — existing wins by having lower id)
        await db.transaction.update({
          where: { id: newTxn.id },
          data: { isDuplicate: true, duplicateOfId: existing.id },
        });
      }
      duplicatesFound++;
      break;
    }
  }

  return duplicatesFound;
}
