import { NextResponse } from "next/server";
import { categorizeTransactions } from "@/lib/services/categorizer";

export async function POST() {
  const result = await categorizeTransactions();
  return NextResponse.json(result);
}
