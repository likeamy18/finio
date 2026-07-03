import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const days = parseInt(req.nextUrl.searchParams.get("days") ?? "90");
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const transactions = await db.transaction.findMany({
    where: { isDuplicate: false, amount: { gt: 0 }, date: { gte: startDate } },
    select: { date: true, amount: true },
    orderBy: { date: "asc" },
  });

  // Aggregate by day
  const dayMap = new Map<string, number>();
  for (const t of transactions) {
    const key = t.date.toISOString().slice(0, 10);
    dayMap.set(key, (dayMap.get(key) ?? 0) + t.amount);
  }

  // Fill in all days including zeros
  const allDays: { date: string; amount: number }[] = [];
  const cur = new Date(startDate);
  const end = new Date();
  while (cur <= end) {
    const key = cur.toISOString().slice(0, 10);
    allDays.push({ date: key, amount: dayMap.get(key) ?? 0 });
    cur.setDate(cur.getDate() + 1);
  }

  // 7-day rolling average
  const windowSize = 7;
  const result = allDays.map((d, i) => {
    const start = Math.max(0, i - windowSize + 1);
    const window = allDays.slice(start, i + 1);
    const avg = window.reduce((s, x) => s + x.amount, 0) / window.length;
    return { ...d, rollingAvg: Math.round(avg) };
  });

  return NextResponse.json(result);
}
