import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const year = parseInt(req.nextUrl.searchParams.get("year") ?? String(new Date().getFullYear()));

  const transactions = await db.transaction.findMany({
    where: {
      isDuplicate: false,
      amount: { gt: 0 },
      date: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) },
    },
    include: { category: { select: { name: true, color: true, parentId: true } } },
  });

  // Group by month and category
  const monthMap = new Map<string, Map<string, { amount: number; color: string }>>();

  for (let m = 1; m <= 12; m++) {
    monthMap.set(`${year}-${String(m).padStart(2, "0")}`, new Map());
  }

  for (const txn of transactions) {
    const month = `${txn.date.getFullYear()}-${String(txn.date.getMonth() + 1).padStart(2, "0")}`;
    const catName = txn.category?.name ?? "Uncategorized";
    const catColor = txn.category?.color ?? "#9ca3af";

    const monthData = monthMap.get(month);
    if (!monthData) continue;

    const existing = monthData.get(catName);
    if (existing) {
      existing.amount += txn.amount;
    } else {
      monthData.set(catName, { amount: txn.amount, color: catColor });
    }
  }

  const result = [...monthMap.entries()].map(([month, cats]) => ({
    month,
    total: [...cats.values()].reduce((s, c) => s + c.amount, 0),
    categories: [...cats.entries()].map(([name, d]) => ({ name, ...d })),
  }));

  return NextResponse.json(result);
}
