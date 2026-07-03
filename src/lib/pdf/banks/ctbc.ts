import type { ParsedTransaction } from "@/types";
import { parsePdfText } from "@/lib/services/claude";

// CTBC (中國信託) — delegates to Claude since statement layouts vary by card type
export async function parseCTBC(text: string): Promise<{
  transactions: ParsedTransaction[];
  periodStart?: Date;
  periodEnd?: Date;
}> {
  try {
    const transactions = await parsePdfText(text);
    return { transactions };
  } catch (err) {
    console.error("CTBC parse failed:", err);
    return { transactions: [] };
  }
}
