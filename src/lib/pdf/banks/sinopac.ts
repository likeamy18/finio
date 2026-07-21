import type { ParsedTransaction } from "@/types";

// Parses 永豐銀行 (Bank SinoPac) credit card statement text.
// Statement uses Gregorian dates throughout (unlike Cathay/Fubon's ROC years).
//
// Transaction line format:
//   消費日 入帳日 [卡號末四碼] 帳單說明 臺幣金額
//   e.g.: 05/17 05/20 0206 A- 家樂福量販新店店－自助 384
//   e.g.: 06/02 06/02   永豐自扣已入帳，謝謝！ -19,107   (auto-payment, not a real expense — skipped)
const TXN_LINE =
  /^(\d{2})\/(\d{2})\s+\d{2}\/\d{2}\s+(?:\d{4}\s+)?(.+?)\s+(-?[\d,]+)\s*$/;

// Internal transaction-type codes prefixing the merchant name (A- = 一般消費,
// MF-/MA- = other types) — strip so keyword categorization matches the merchant.
const DESC_PREFIX = /^[A-Z]{1,3}-\s*/;

const SKIP_KEYWORDS = [
  "自扣已入帳",
  "消費回饋入帳戶",
  "應繳金額合計",
  "繳款小計",
];

export async function parseSinopac(text: string): Promise<{
  transactions: ParsedTransaction[];
  periodStart?: Date;
  periodEnd?: Date;
}> {
  // 結帳日 gives both the statement's Gregorian year/month and its period end.
  let year = new Date().getFullYear();
  let stmtMonth = new Date().getMonth() + 1;
  let periodEnd: Date | undefined;
  const closingMatch = text.match(/結帳日\s*(\d{4})\/(\d{2})\/(\d{2})/);
  if (closingMatch) {
    year = parseInt(closingMatch[1]);
    stmtMonth = parseInt(closingMatch[2]);
    periodEnd = new Date(year, stmtMonth - 1, parseInt(closingMatch[3]));
  }

  const transactions: ParsedTransaction[] = [];

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (SKIP_KEYWORDS.some((kw) => line.includes(kw))) continue;

    const m = line.match(TXN_LINE);
    if (!m) continue;

    const [, monthStr, dayStr, descRaw, amountStr] = m;
    const amount = parseFloat(amountStr.replace(/,/g, ""));
    if (isNaN(amount) || amount === 0) continue;

    const month = parseInt(monthStr);
    const day = parseInt(dayStr);
    const description = descRaw.replace(DESC_PREFIX, "").replace(/\s+/g, " ").trim();
    if (!description) continue;

    // A transaction month later than the statement's closing month belongs to
    // the previous calendar year (e.g. a December charge on a January statement).
    const txYear = month > stmtMonth ? year - 1 : year;

    transactions.push({
      date: new Date(txYear, month - 1, day),
      description,
      amount,
      currency: "TWD",
      extra: { bank: "SinoPac" },
    });
  }

  return { transactions, periodEnd };
}
