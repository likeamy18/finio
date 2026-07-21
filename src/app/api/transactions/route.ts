import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getEssentialCategoryIds } from "@/lib/services/necessity";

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
  const bank = sp.get("bank");
  if (source === "manual") {
    where.statementId = null;
  } else {
    const statementFilter: Record<string, string> = {};
    if (source) statementFilter.sourceType = source;
    if (bank) statementFilter.sourceName = bank;
    if (Object.keys(statementFilter).length > 0) where.statement = statementFilter;
  }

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

const PAYMENT_METHODS = ["credit_card", "cash", "bank_transfer", "other"];
const NECESSITY_VALUES = ["essential", "discretionary"];

export async function POST(req: NextRequest) {
  const body = await req.json() as {
    date?: string;
    description?: string;
    amount?: number;
    categoryId?: number | null;
    paymentMethod?: string;
    necessity?: string | null;
  };

  if (!body.date || !body.description || typeof body.amount !== "number") {
    return NextResponse.json({ error: "date, description, and amount are required" }, { status: 400 });
  }
  if (!body.paymentMethod || !PAYMENT_METHODS.includes(body.paymentMethod)) {
    return NextResponse.json({ error: "a valid paymentMethod is required" }, { status: 400 });
  }
  if (body.necessity && !NECESSITY_VALUES.includes(body.necessity)) {
    return NextResponse.json({ error: "invalid necessity" }, { status: 400 });
  }

  // Fixed-bill categories (rent, utilities, insurance, ...) default to essential
  // unless the user picked a necessity themselves in the add-transaction form.
  let necessity = body.necessity ?? null;
  if (necessity === null && body.categoryId) {
    const essentialCategoryIds = await getEssentialCategoryIds();
    if (essentialCategoryIds.has(body.categoryId)) necessity = "essential";
  }

  const txn = await db.transaction.create({
    data: {
      date: new Date(body.date),
      description: body.description,
      amount: body.amount,
      paymentMethod: body.paymentMethod,
      necessity,
      categoryId: body.categoryId ?? null,
      categorySource: body.categoryId ? "manual" : null,
    },
    include: { category: true },
  });

  return NextResponse.json(txn, { status: 201 });
}
