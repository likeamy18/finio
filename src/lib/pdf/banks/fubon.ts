import type { ParsedTransaction } from "@/types";

// Regex: ROC_DATE  DESCRIPTION  POSTING_ROC_DATE  [FX info]  TWD_AMOUNT
// ROC date is 3-digit year, e.g. 114/04/10
const TXN_LINE =
  /^(\d{3})\/(\d{2})\/(\d{2})\s+(.*?)\s+\d{3}\/\d{2}\/\d{2}.*?(-?\d[\d,]*)\s*$/;

// Skip lines containing these keywords even if they start with a date
const SKIP_KEYWORDS = [
  "自動扣繳",
  "繳款小計",
  "前期應繳",
  "本期應繳",
  "最低應繳",
  "末４碼",
  "正卡末",
  "消費日期",
];

// Foreign transaction service fee — always appears as its own line directly
// after the foreign purchase it applies to, e.g. "國外交易服務費（簽帳 15,134 )".
// The number in parens is the parent transaction's TWD amount, which lets us
// fold the fee into that transaction instead of listing it as a separate line.
const FX_FEE_LINE = /^國外交易服務費（簽帳\s*([\d,]+)\s*\)/;

// Foreign-currency line, e.g. "1140428/ KRW 30000.00/ KOR" — lets the
// categorizer fall back to a sensible default for merchants no keyword rule covers.
const FX_INFO = /\b([A-Z]{3})\s+([\d,.]+)\/\s*([A-Z]{2,3})\b/;

function rocToDate(year: string, month: string, day: string): Date {
  return new Date(parseInt(year) + 1911, parseInt(month) - 1, parseInt(day));
}

export async function parseFubon(text: string): Promise<{
  transactions: ParsedTransaction[];
  periodStart?: Date;
  periodEnd?: Date;
}> {
  // Extract billing month from "帳單年月 ... 114/05"
  const periodMatch = text.match(/帳單年月[^\d]*(\d{3})\/(\d{2})/);
  let periodStart: Date | undefined;
  let periodEnd: Date | undefined;
  if (periodMatch) {
    const y = parseInt(periodMatch[1]) + 1911;
    const m = parseInt(periodMatch[2]);
    periodStart = new Date(y, m - 1, 1);
    periodEnd = new Date(y, m, 0); // last day of billing month
  }

  const transactions: ParsedTransaction[] = [];

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (SKIP_KEYWORDS.some((kw) => line.includes(kw))) continue;

    const m = line.match(TXN_LINE);
    if (!m) continue;

    const [, rocYear, month, day, description, amountStr] = m;
    const amount = parseFloat(amountStr.replace(/,/g, ""));
    if (amount === 0) continue;

    const feeMatch = description.match(FX_FEE_LINE);
    if (feeMatch) {
      const refAmount = parseFloat(feeMatch[1].replace(/,/g, ""));
      const prev = transactions[transactions.length - 1];
      if (prev && prev.amount === refAmount) {
        prev.amount += amount;
        prev.extra.fxFee = amount;
        continue;
      }
      // No matching preceding transaction — keep the fee as its own line
      // rather than silently dropping or misattributing it.
    }

    const extra: Record<string, unknown> = {};
    const fxMatch = line.match(FX_INFO);
    if (fxMatch) {
      extra.foreignCurrency = fxMatch[1];
      extra.foreignAmount = parseFloat(fxMatch[2].replace(/,/g, ""));
      extra.foreignCountry = fxMatch[3];
    }

    transactions.push({
      date: rocToDate(rocYear, month, day),
      description: description.replace(/\s+/g, " ").trim(),
      amount,
      currency: "TWD",
      extra,
    });
  }

  return { transactions, periodStart, periodEnd };
}
