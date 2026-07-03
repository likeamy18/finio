import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rules = await db.categoryRule.findMany({ where: { categoryId: parseInt(id) } });
  return NextResponse.json(rules);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json() as { keyword: string; matchType?: string; priority?: number };
  const rule = await db.categoryRule.create({
    data: {
      categoryId: parseInt(id),
      keyword: body.keyword,
      matchType: body.matchType ?? "contains",
      priority: body.priority ?? 0,
    },
  });
  return NextResponse.json(rule);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const ruleId = url.searchParams.get("ruleId");
  if (!ruleId) return NextResponse.json({ error: "ruleId required" }, { status: 400 });
  await db.categoryRule.delete({ where: { id: parseInt(ruleId) } });
  return NextResponse.json({ ok: true });
}
