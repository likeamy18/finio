import type { ParsedTransaction } from "@/types";

// Parses 國泰世華 (Cathay United Bank) credit card statement text
// Statement uses ROC years: "115年" = 1911 + 115 = 2026 CE
//
// Transaction line format:
//   MM/DD  MM/DD  DESCRIPTION  AMOUNT  CARD4  [MOBILE4]  [COUNTRY  CURRENCY  [FOREIGN_AMT  DATE]]
//   e.g.: 05/25  05/28  統一時代百貨台北店  230  9171  1685  TW  TWD
//   e.g.: 06/15  06/16  ANTHROPIC* CLAUDE SUB  633  9171  US  USD  20.00  06/15
export async function parseCathay(text: string): Promise<{
  transactions: ParsedTransaction[];
  periodStart?: Date;
  periodEnd?: Date;
}> {
  const transactions: ParsedTransaction[] = [];

  // ROC year: look for the statement header "信用卡帳單 115年6月" specifically.
  // Cannot use the first /\d{3}年\d{1,2}月/ match — earlier text contains unrelated
  // dates like "116年5月31日前" (points expiry notice) that would give the wrong year.
  let year = new Date().getFullYear();
  let stmtMonth = new Date().getMonth() + 1;
  const stmtHeader = text.match(/信用卡帳單\s*(\d{3})年\s*(\d{1,2})月/);
  if (stmtHeader) {
    year = parseInt(stmtHeader[1]) + 1911;
    stmtMonth = parseInt(stmtHeader[2]);
  } else {
    // Fallback: derive from 帳單結帳日 in YYY/MM/DD format (e.g. 115/06/28)
    const rocDate = text.match(/(\d{3})\/(\d{2})\/(\d{2})/);
    if (rocDate) year = parseInt(rocDate[1]) + 1911;
  }

  // Period end from 帳單結帳日 — first ROC date in format YYY/MM/DD
  let periodEnd: Date | undefined;
  const periodDateMatch = text.match(/(\d{3})\/(\d{2})\/(\d{2})/);
  if (periodDateMatch) {
    periodEnd = new Date(
      parseInt(periodDateMatch[1]) + 1911,
      parseInt(periodDateMatch[2]) - 1,
      parseInt(periodDateMatch[3])
    );
  }

  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);

  for (const line of lines) {
    // Pattern: MM/DD <sep> MM/DD <sep> DESCRIPTION <sep> AMOUNT <sep> CARD4 <anything>
    // AMOUNT can be negative (refund: -380), can have comma separators (5,950)
    // CARD4 anchors after the amount — prevents ambiguity with numeric descriptions
    const match = line.match(
      /^(\d{2})\/(\d{2})\s+\d{2}\/\d{2}\s+(.+?)\s+(-?[\d,]+)\s+\d{4}/
    );
    if (!match) continue;

    const month = parseInt(match[1]);
    const day = parseInt(match[2]);
    const description = match[3].trim();
    const amount = parseFloat(match[4].replace(/,/g, ""));

    if (isNaN(amount) || amount === 0) continue;

    // Skip auto-payment and balance summary lines
    if (/本行自動扣繳|繳款小計|上期帳單/.test(description)) continue;

    // Detect foreign currency transactions: "US  USD  20.00"
    const extra: Record<string, unknown> = { bank: "Cathay" };
    const fxMatch = line.match(/\b([A-Z]{2})\s+(USD|EUR|JPY|GBP|CNY|HKD|AUD|SGD)\s+([\d.]+)/);
    if (fxMatch) {
      extra.foreignCurrency = fxMatch[2];
      extra.foreignAmount = parseFloat(fxMatch[3]);
    }

    // If the transaction month is later in the year than the statement month,
    // the charge belongs to the previous calendar year (e.g. December charge
    // appearing in a January billing statement).
    const txYear = month > stmtMonth ? year - 1 : year;
    transactions.push({
      date: new Date(txYear, month - 1, day),
      description,
      amount,
      currency: "TWD",
      extra,
    });
  }

  return { transactions, periodEnd };
}
