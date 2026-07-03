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
  return NextResponse.json(txn);
}
