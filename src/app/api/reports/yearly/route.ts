import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const year = parseInt(sp.get("year") ?? String(new Date().getFullYear()));
  const compareYear = parseInt(sp.get("compareYear") ?? String(year - 1));

  async function getMonthlyTotals(y: number) {
    const txns = await db.transaction.findMany({
      where: { isDuplicate: false, amount: { gt: 0 }, date: { gte: new Date(y, 0, 1), lt: new Date(y + 1, 0, 1) } },
      select: { date: true, amount: true },
    });
    const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, total: 0 }));
    for (const t of txns) months[t.date.getMonth()].total += t.amount;
    return months;
  }

  const [current, compare] = await Promise.all([getMonthlyTotals(year), getMonthlyTotals(compareYear)]);

  const data = current.map((c, i) => ({
    month: String(c.month).padStart(2, "0"),
    [`${year}`]: Math.round(c.total),
    [`${compareYear}`]: Math.round(compare[i].total),
  }));

  const yearTotal = current.reduce((s, m) => s + m.total, 0);
  const compareTotal = compare.reduce((s, m) => s + m.total, 0);

  return NextResponse.json({ data, year, compareYear, yearTotal, compareTotal });
}
