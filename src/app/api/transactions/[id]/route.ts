import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json() as { categoryId?: number | null; notes?: string; isDuplicate?: boolean };

  const data: Parameters<typeof db.transaction.update>[0]["data"] = {};
  if ("categoryId" in body) {
    data.categoryId = body.categoryId;
    data.categorySource = body.categoryId ? "manual" : null;
  }
  if ("notes" in body) data.notes = body.notes;
  if ("isDuplicate" in body) {
    data.isDuplicate = body.isDuplicate;
    if (!body.isDuplicate) data.duplicateOfId = null;
  }

  const txn = await db.transaction.update({
    where: { id: parseInt(id) },
    data,
    include: { category: true },
  });

  // Manually categorizing teaches the categorizer: remember this exact
  // description so future statements (and other already-uncategorized
  // transactions with the same description) categorize automatically
  // without needing the AI fallback.
  if ("categoryId" in body && body.categoryId) {
    const existingRule = await db.categoryRule.findFirst({
      where: { keyword: txn.description, matchType: "exact" },
    });
    if (existingRule) {
      if (existingRule.categoryId !== body.categoryId) {
        await db.categoryRule.update({
          where: { id: existingRule.id },
          data: { categoryId: body.categoryId },
        });
      }
    } else {
      await db.categoryRule.create({
        data: {
          categoryId: body.categoryId,
          keyword: txn.description,
          matchType: "exact",
          priority: 20,
        },
      });
    }

    await db.transaction.updateMany({
      where: { description: txn.description, categoryId: null, id: { not: txn.id } },
      data: { categoryId: body.categoryId, categorySource: "keyword" },
    });
  }

  return NextResponse.json(txn);
}
