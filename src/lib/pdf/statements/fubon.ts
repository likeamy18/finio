import type { ParsedTransaction } from "@/types";
import { parseLedgerLines, toExpenseTransactions } from "./shared";

// Parses 台北富邦銀行 (Taipei Fubon Bank) 綜合對帳單 (consolidated account statement).
export async function parseFubonStatement(text: string): Promise<{
  transactions: ParsedTransaction[];
  periodStart?: Date;
  periodEnd?: Date;
}> {
  let periodStart: Date | undefined;
  let periodEnd: Date | undefined;
  const periodMatch = text.match(/對帳單期間[：:]\s*(\d{4})\/(\d{2})\/(\d{2})~(\d{4})\/(\d{2})\/(\d{2})/);
  if (periodMatch) {
    periodStart = new Date(parseInt(periodMatch[1]), parseInt(periodMatch[2]) - 1, parseInt(periodMatch[3]));
    periodEnd = new Date(parseInt(periodMatch[4]), parseInt(periodMatch[5]) - 1, parseInt(periodMatch[6]));
  }

  const rows = parseLedgerLines(text);
  const transactions = toExpenseTransactions(rows, "Fubon");
  return { transactions, periodStart, periodEnd };
}
