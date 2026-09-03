import { db } from "@/lib/db";

// Fixed palette so a given bank always renders in the same color, regardless
// of which months/years it happens to appear in.
const SOURCE_PALETTE = ["#6366f1", "#f97316", "#0ea5e9", "#ec4899", "#eab308", "#14b8a6", "#8b5cf6", "#f43f5e"];
const CASH_LABEL = "現金消費";
const CASH_COLOR = "#22c55e";

function colorForSource(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return SOURCE_PALETTE[Math.abs(hash) % SOURCE_PALETTE.length];
}

// For advance-payment transactions, only the self-burden portion counts toward
// spending totals — the rest was paid on someone else's behalf and gets reimbursed.
export function effectiveAmount(txn: { amount: number; isAdvance: boolean; selfAmount: number | null }) {
  return txn.isAdvance && txn.selfAmount != null ? txn.selfAmount : txn.amount;
}

const MANUAL_PAYMENT_LABELS: Record<string, string> = {
  credit_card: "信用卡（手動）",
  cash: CASH_LABEL,
  bank_transfer: "匯款",
  other: "其他",
};

export async function getMonthlyReport(year: number) {
  const transactions = await db.transaction.findMany({
    where: {
      isDuplicate: false,
      amount: { gt: 0 },
      date: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) },
    },
    select: {
      date: true,
      amount: true,
      isAdvance: true,
      selfAmount: true,
      paymentMethod: true,
      statement: { select: { sourceType: true, sourceName: true } },
    },
  });

  const monthMap = new Map<string, Map<string, { amount: number; color: string }>>();
  for (let m = 1; m <= 12; m++) {
    monthMap.set(`${year}-${String(m).padStart(2, "0")}`, new Map());
  }

  for (const txn of transactions) {
    const month = `${txn.date.getFullYear()}-${String(txn.date.getMonth() + 1).padStart(2, "0")}`;

    let sourceName: string;
    let isCash: boolean;
    if (txn.statement) {
      isCash = txn.statement.sourceType === "expense_app";
      sourceName = isCash ? CASH_LABEL : txn.statement.sourceName;
    } else {
      sourceName = MANUAL_PAYMENT_LABELS[txn.paymentMethod ?? "other"] ?? MANUAL_PAYMENT_LABELS.other;
      isCash = sourceName === CASH_LABEL;
    }
    const sourceColor = isCash ? CASH_COLOR : colorForSource(sourceName);

    const monthData = monthMap.get(month);
    if (!monthData) continue;
    const amount = effectiveAmount(txn);
    const existing = monthData.get(sourceName);
    if (existing) existing.amount += amount;
    else monthData.set(sourceName, { amount, color: sourceColor });
  }

  return [...monthMap.entries()].map(([month, srcs]) => ({
    month,
    total: [...srcs.values()].reduce((s, c) => s + c.amount, 0),
    sources: [...srcs.entries()].map(([name, d]) => ({ name, ...d })),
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
    select: {
      amount: true,
      isAdvance: true,
      selfAmount: true,
      categoryId: true,
      category: { select: { name: true, color: true, icon: true } },
    },
  });

  const catMap = new Map<number | null, { id: number | null; name: string; color: string; icon: string; amount: number; count: number }>();
  for (const txn of transactions) {
    const key = txn.categoryId;
    const amount = effectiveAmount(txn);
    const existing = catMap.get(key);
    if (existing) { existing.amount += amount; existing.count++; }
    else catMap.set(key, { id: key, name: txn.category?.name ?? "Uncategorized", color: txn.category?.color ?? "#9ca3af", icon: txn.category?.icon ?? "❓", amount, count: 1 });
  }

  const total = [...catMap.values()].reduce((s, c) => s + c.amount, 0);
  const categories = [...catMap.values()]
    .sort((a, b) => b.amount - a.amount)
    .map((c) => ({ ...c, percentage: total > 0 ? (c.amount / total) * 100 : 0 }));

  return { total, categories };
}

export async function getNecessityReport(year: number, month?: number) {
  const dateFilter = month != null
    ? { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) }
    : { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) };

  const transactions = await db.transaction.findMany({
    where: { isDuplicate: false, amount: { gt: 0 }, date: dateFilter },
    select: { amount: true, isAdvance: true, selfAmount: true, necessity: true },
  });

  let essential = 0;
  let discretionary = 0;
  let unclassified = 0;
  for (const txn of transactions) {
    const amount = effectiveAmount(txn);
    if (txn.necessity === "essential") essential += amount;
    else if (txn.necessity === "discretionary") discretionary += amount;
    else unclassified += amount;
  }

  const total = essential + discretionary + unclassified;
  return { essential, discretionary, unclassified, total };
}

export async function getYearlyReport(year: number, compareYear: number) {
  async function getMonthlyTotals(y: number) {
    const txns = await db.transaction.findMany({
      where: { isDuplicate: false, amount: { gt: 0 }, date: { gte: new Date(y, 0, 1), lt: new Date(y + 1, 0, 1) } },
      select: { date: true, amount: true, isAdvance: true, selfAmount: true },
    });
    const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, total: 0 }));
    for (const t of txns) months[t.date.getMonth()].total += effectiveAmount(t);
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
    select: { date: true, amount: true, isAdvance: true, selfAmount: true },
    orderBy: { date: "asc" },
  });

  const dayMap = new Map<string, number>();
  for (const t of transactions) {
    const key = t.date.toISOString().slice(0, 10);
    dayMap.set(key, (dayMap.get(key) ?? 0) + effectiveAmount(t));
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
