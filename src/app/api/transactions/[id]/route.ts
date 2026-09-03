import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getEssentialCategoryIds } from "@/lib/services/necessity";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const txnId = parseInt(id);
  const body = await req.json() as {
    categoryId?: number | null;
    notes?: string;
    isDuplicate?: boolean;
    necessity?: string | null;
    paymentMethod?: string | null;
    isAdvance?: boolean;
    selfAmount?: number | null;
  };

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
  if ("necessity" in body) data.necessity = body.necessity;
  if ("paymentMethod" in body) data.paymentMethod = body.paymentMethod;
  if ("isAdvance" in body) {
    data.isAdvance = body.isAdvance;
    if (!body.isAdvance) data.selfAmount = null;
  }
  if ("selfAmount" in body) data.selfAmount = body.selfAmount;

  // Fixed-bill categories (rent, utilities, insurance, ...) are essential by
  // default — but never override a necessity the caller/user set explicitly.
  let essentialCategoryIds: Set<number> | null = null;
  if ("categoryId" in body && body.categoryId && !("necessity" in body)) {
    essentialCategoryIds = await getEssentialCategoryIds();
    if (essentialCategoryIds.has(body.categoryId)) {
      const existing = await db.transaction.findUnique({ where: { id: txnId }, select: { necessity: true } });
      if (existing && existing.necessity == null) data.necessity = "essential";
    }
  }

  const txn = await db.transaction.update({
    where: { id: txnId },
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

    essentialCategoryIds ??= await getEssentialCategoryIds();
    if (essentialCategoryIds.has(body.categoryId)) {
      await db.transaction.updateMany({
        where: { description: txn.description, categoryId: body.categoryId, necessity: null, id: { not: txn.id } },
        data: { necessity: "essential" },
      });
    }
  }

  return NextResponse.json(txn);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const txn = await db.transaction.findUnique({ where: { id: parseInt(id) } });

  if (!txn) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (txn.statementId !== null) {
    return NextResponse.json({ error: "Only manually-added transactions can be deleted" }, { status: 400 });
  }

  await db.transaction.delete({ where: { id: txn.id } });
  return NextResponse.json({ ok: true });
}
