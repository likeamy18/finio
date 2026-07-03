import type { ParsedTransaction } from "@/types";
import { parsePdfText } from "@/lib/services/claude";

// Claude-powered fallback parser for unrecognized bank formats
export async function parseGeneric(text: string): Promise<{
  transactions: ParsedTransaction[];
  periodStart?: Date;
  periodEnd?: Date;
}> {
  try {
    const transactions = await parsePdfText(text);
    return { transactions };
  } catch (err) {
    console.error("Generic PDF parse failed:", err);
    return { transactions: [] };
  }
}
