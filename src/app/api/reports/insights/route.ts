import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getInsights } from "@/lib/services/claude";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const now = new Date();
  const year = parseInt(sp.get("year") ?? String(now.getFullYear()));
  const month = parseInt(sp.get("month") ?? String(now.getMonth() + 1));

  const cacheKey = `insights-${year}-${month}`;

  // Check 24-hour cache
  const cached = await db.insightsCache.findUnique({ where: { key: cacheKey } });
  if (cached) {
    const age = Date.now() - cached.createdAt.getTime();
    if (age < 24 * 60 * 60 * 1000) {
      return NextResponse.json({ content: cached.content, cached: true });
    }
    await db.insightsCache.delete({ where: { key: cacheKey } });
  }

  const dateFilter = { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) };

  const transactions = await db.transaction.findMany({
    where: { isDuplicate: false, amount: { gt: 0 }, date: dateFilter },
    include: { category: { select: { name: true } } },
  });

  if (transactions.length === 0) {
    return NextResponse.json({ content: null });
  }

  const totalAmount = transactions.reduce((s, t) => s + t.amount, 0);

  const catMap = new Map<string, number>();
  for (const t of transactions) {
    const cat = t.category?.name ?? "Uncategorized";
    catMap.set(cat, (catMap.get(cat) ?? 0) + t.amount);
  }
  const categories = [...catMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, amount]) => ({ name, amount: Math.round(amount), percentage: Math.round((amount / totalAmount) * 100) }));

  const merchantMap = new Map<string, number>();
  for (const t of transactions) merchantMap.set(t.description, (merchantMap.get(t.description) ?? 0) + t.amount);
  const topMerchants = [...merchantMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([description, total]) => ({ description, total: Math.round(total) }));

  try {
    const content = await getInsights({
      month: `${year}年${month}月`,
      totalAmount: Math.round(totalAmount),
      categories,
      topMerchants,
    });

    // upsert instead of delete+create to handle concurrent requests hitting
    // a stale cache at the same time (avoids unique-constraint collision).
    await db.insightsCache.upsert({
      where: { key: cacheKey },
      create: { key: cacheKey, content },
      update: { content, createdAt: new Date() },
    });
    return NextResponse.json({ content, cached: false });
  } catch (err) {
    console.error("Insights generation failed:", err);
    return NextResponse.json({ error: "Failed to generate insights" }, { status: 500 });
  }
}
