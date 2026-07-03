import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json() as { name?: string; color?: string; icon?: string };
  const category = await db.category.update({ where: { id: parseInt(id) }, data: body });
  return NextResponse.json(category);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const catId = parseInt(id);
  // Move transactions to Uncategorized
  const uncategorized = await db.category.findFirst({ where: { name: "Uncategorized" } });
  await db.transaction.updateMany({
    where: { categoryId: catId },
    data: { categoryId: uncategorized?.id ?? null },
  });
  await db.category.delete({ where: { id: catId } });
  return NextResponse.json({ ok: true });
}
