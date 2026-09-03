import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const categories = await db.category.findMany({
    orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }],
    include: { rules: true, _count: { select: { transactions: true } } },
  });
  return NextResponse.json(categories);
}

export async function POST(req: NextRequest) {
  const body = await req.json() as { name: string; parentId?: number; color?: string; icon?: string };
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  try {
    const category = await db.category.create({
      data: {
        name: body.name.trim(),
        parentId: body.parentId ?? null,
        color: body.color ?? "#6366f1",
        icon: body.icon ?? "📦",
      },
    });
    return NextResponse.json(category);
  } catch {
    return NextResponse.json({ error: "A category with that name already exists" }, { status: 400 });
  }
}
