import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json() as { name?: string; color?: string; icon?: string };
  try {
    const category = await db.category.update({ where: { id: parseInt(id) }, data: body });
    return NextResponse.json(category);
  } catch {
    return NextResponse.json({ error: "A category with that name already exists" }, { status: 400 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const catId = parseInt(id);

  // The parent/child relation isn't a DB-enforced cascade — deleting a parent
  // that still has children would silently orphan them (dangling parentId,
  // invisible in the tree but still assignable to transactions).
  const childCount = await db.category.count({ where: { parentId: catId } });
  if (childCount > 0) {
    return NextResponse.json(
      { error: `Delete or move its ${childCount} subcategories first` },
      { status: 400 }
    );
  }

  // Move transactions to Uncategorized
  const uncategorized = await db.category.findFirst({ where: { name: "Uncategorized" } });
  await db.transaction.updateMany({
    where: { categoryId: catId },
    data: { categoryId: uncategorized?.id ?? null },
  });
  await db.category.delete({ where: { id: catId } });
  return NextResponse.json({ ok: true });
}
