import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const page = parseInt(sp.get("page") ?? "1");
  const pageSize = 50;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = {
    isDuplicate: sp.get("showDuplicates") === "1" ? undefined : false,
  };

  const year = sp.get("year");
  const month = sp.get("month");
  if (year || month) {
    const y = parseInt(year ?? String(new Date().getFullYear()));
    const m = month ? parseInt(month) : null;
    where.date = {
      gte: new Date(y, (m ?? 1) - 1, 1),
      lt: m ? new Date(y, m, 1) : new Date(y + 1, 0, 1),
    };
  }

  const categoryId = sp.get("categoryId");
  if (categoryId) where.categoryId = parseInt(categoryId);

  const source = sp.get("source");
  if (source) where.statement = { sourceType: source };

  const search = sp.get("search");
  if (search) where.description = { contains: search };

  const [transactions, total] = await Promise.all([
    db.transaction.findMany({
      where,
      orderBy: { date: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { category: true, statement: { select: { sourceName: true, sourceType: true } } },
    }),
    db.transaction.count({ where }),
  ]);

  return NextResponse.json({ transactions, total, page, pageSize });
}
