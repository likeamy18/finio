import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const year = parseInt(sp.get("year") ?? String(new Date().getFullYear()));
  const month = sp.get("month");

  const dateFilter = month
    ? { gte: new Date(year, parseInt(month) - 1, 1), lt: new Date(year, parseInt(month), 1) }
    : { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) };

  const transactions = await db.transaction.findMany({
    where: { isDuplicate: false, amount: { gt: 0 }, date: dateFilter },
    include: { category: { select: { id: true, name: true, color: true, icon: true } } },
  });

  const catMap = new Map<number | null, { id: number | null; name: string; color: string; icon: string; amount: number; count: number }>();

  for (const txn of transactions) {
    const key = txn.categoryId;
    const existing = catMap.get(key);
    if (existing) {
      existing.amount += txn.amount;
      existing.count++;
    } else {
      catMap.set(key, {
        id: key,
        name: txn.category?.name ?? "Uncategorized",
        color: txn.category?.color ?? "#9ca3af",
        icon: txn.category?.icon ?? "❓",
        amount: txn.amount,
        count: 1,
      });
    }
  }

  const total = [...catMap.values()].reduce((s, c) => s + c.amount, 0);
  const categories = [...catMap.values()]
    .sort((a, b) => b.amount - a.amount)
    .map((c) => ({ ...c, percentage: total > 0 ? (c.amount / total) * 100 : 0 }));

  return NextResponse.json({ total, categories });
}
