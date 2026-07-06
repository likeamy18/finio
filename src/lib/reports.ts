import { db } from "@/lib/db";

export async function getMonthlyReport(year: number) {
  const transactions = await db.transaction.findMany({
    where: {
      isDuplicate: false,
      amount: { gt: 0 },
      date: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) },
    },
    select: { date: true, amount: true, category: { select: { name: true, color: true } } },
  });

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
    if (existing) existing.amount += txn.amount;
    else monthData.set(catName, { amount: txn.amount, color: catColor });
  }

  return [...monthMap.entries()].map(([month, cats]) => ({
    month,
    total: [...cats.values()].reduce((s, c) => s + c.amount, 0),
    categories: [...cats.entries()].map(([name, d]) => ({ name, ...d })),
  }));
}

export async function getCategoryReport(year: number, month?: number) {
  // Use != null so that month=0 (January via JS Date.getMonth()) still uses
  // the per-month filter rather than falling through to the year-wide query.
  const dateFilter = month != null
    ? { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) }
    : { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) };

  const transactions = await db.transaction.findMany({
    where: { isDuplicate: false, amount: { gt: 0 }, date: dateFilter },
    select: { amount: true, categoryId: true, category: { select: { name: true, color: true, icon: true } } },
  });

  const catMap = new Map<number | null, { id: number | null; name: string; color: string; icon: string; amount: number; count: number }>();
  for (const txn of transactions) {
    const key = txn.categoryId;
    const existing = catMap.get(key);
    if (existing) { existing.amount += txn.amount; existing.count++; }
    else catMap.set(key, { id: key, name: txn.category?.name ?? "Uncategorized", color: txn.category?.color ?? "#9ca3af", icon: txn.category?.icon ?? "❓", amount: txn.amount, count: 1 });
  }

  const total = [...catMap.values()].reduce((s, c) => s + c.amount, 0);
  const categories = [...catMap.values()]
    .sort((a, b) => b.amount - a.amount)
    .map((c) => ({ ...c, percentage: total > 0 ? (c.amount / total) * 100 : 0 }));

  return { total, categories };
}

export async function getYearlyReport(year: number, compareYear: number) {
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
  return { data, year, compareYear, yearTotal, compareTotal };
}

export async function getTrendReport(days: number) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const transactions = await db.transaction.findMany({
    where: { isDuplicate: false, amount: { gt: 0 }, date: { gte: startDate } },
    select: { date: true, amount: true },
    orderBy: { date: "asc" },
  });

  const dayMap = new Map<string, number>();
  for (const t of transactions) {
    const key = t.date.toISOString().slice(0, 10);
    dayMap.set(key, (dayMap.get(key) ?? 0) + t.amount);
  }

  const allDays: { date: string; amount: number }[] = [];
  const cur = new Date(startDate);
  const end = new Date();
  while (cur <= end) {
    const key = cur.toISOString().slice(0, 10);
    allDays.push({ date: key, amount: dayMap.get(key) ?? 0 });
    cur.setDate(cur.getDate() + 1);
  }

  return allDays.map((d, i) => {
    const win = allDays.slice(Math.max(0, i - 6), i + 1);
    return { ...d, rollingAvg: Math.round(win.reduce((s, x) => s + x.amount, 0) / win.length) };
  });
}
