import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const statement = await db.statement.findUnique({
    where: { id: parseInt(id) },
    include: { transactions: { include: { category: true }, orderBy: { date: "desc" } } },
  });
  if (!statement) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(statement);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await db.statement.delete({ where: { id: parseInt(id) } });
  return NextResponse.json({ ok: true });
}
