import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const mappings = await db.categoryMapping.findMany({
    include: { category: true },
    orderBy: [{ sourceName: "asc" }, { externalCategory: "asc" }],
  });
  return NextResponse.json(mappings);
}

export async function POST(req: NextRequest) {
  const body = await req.json() as { id: number; categoryId: number | null };
  const mapping = await db.categoryMapping.update({
    where: { id: body.id },
    data: { categoryId: body.categoryId },
  });

  // Apply mapping to existing uncategorized transactions from this source
  if (body.categoryId) {
    const m = await db.categoryMapping.findUnique({ where: { id: body.id } });
    if (m) {
      await db.transaction.updateMany({
        where: {
          categoryId: null,
          extra: { contains: `"original_category":"${m.externalCategory}"` },
        },
        data: { categoryId: body.categoryId, categorySource: "csv_mapping" },
      });
    }
  }

  return NextResponse.json(mapping);
}
