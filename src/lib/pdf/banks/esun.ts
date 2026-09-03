import type { ParsedTransaction } from "@/types";

// Parses 玉山銀行 (E.SUN Bank) credit card statement text.
//
// The summary box's field labels (帳單結帳日, 繳款截止日, ...) are baked into a
// background image in E.SUN's template — pdf-parse only extracts the bare
// values, not the labels. The box's field order is fixed though: 本期應繳總金額,
// 繳款截止日, 最低應繳金額, 帳單結帳日, ... — so of the first two YYY/MM/DD-format
// ROC dates in the text, the first is the due date and the second is the
// statement closing date.
//
// Transaction table rows are usually tab-separated columns:
//   消費日\t入帳日\t消費明細\tTWD\t金額                               (domestic)
//   消費日\t入帳日\t消費明細\t消費地\t外幣折算日\tTWD\t金額\tTWD\t金額   (foreign, billed in TWD)
// but pdf-parse sometimes collapses the same table to single-space-separated
// text instead (observed across two statements from the same account with no
// other structural difference) — since a plain space can't be told apart from
// a space inside a multi-word description/location, that variant is parsed
// with a regex anchored on the trailing currency/amount instead of a cell split.
// Dates in the table are Gregorian MM/DD with no year.

const SKIP_KEYWORDS = [
  "回饋", // cashback/point reward credit line, not a real expense
];

// Fallback for the single-space-delimited variant. Anchors on two leading
// MM/DD dates and a trailing CCY/amount (optionally repeated once for a
// foreign-merchant row's 幣別/金額 + 繳款幣別/金額 pair). The description capture
// is lazy, so on a foreign row it also swallows the 消費地/外幣折算日 columns —
// harmless for categorization (still matches on the merchant-name prefix) but
// worth knowing if you go looking for a clean "location" field on these rows.
const SPACE_LINE_RE =
  /^(\d{2})\/(\d{2})\s+\d{2}\/\d{2}\s+(.+?)\s+[A-Z]{3}\s+(-?[\d,.]+)(?:\s+TWD\s+(-?[\d,]+))?\s*$/;

export async function parseEsun(text: string): Promise<{
  transactions: ParsedTransaction[];
  periodStart?: Date;
  periodEnd?: Date;
}> {
  let year = new Date().getFullYear();
  let periodEnd: Date | undefined;

  const rocDates = [...text.matchAll(/(\d{3})\/(\d{2})\/(\d{2})/g)];
  const closing = rocDates[1] ?? rocDates[0];
  if (closing) {
    year = parseInt(closing[1]) + 1911;
    periodEnd = new Date(year, parseInt(closing[2]) - 1, parseInt(closing[3]));
  }
  const stmtMonth = periodEnd ? periodEnd.getMonth() + 1 : new Date().getMonth() + 1;

  const transactions: ParsedTransaction[] = [];

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (SKIP_KEYWORDS.some((kw) => line.includes(kw))) continue;

    let month: number;
    let day: number;
    let description: string;
    let amount: number;
    const extra: Record<string, unknown> = { bank: "ESUN" };

    const cells = line.split("\t").map((c) => c.trim());
    if (cells.length >= 5 && /^\d{2}\/\d{2}$/.test(cells[0]) && /^\d{2}\/\d{2}$/.test(cells[1])) {
      // Tab-delimited: description is always its own cell (column 3, 消費明細).
      description = cells[2];
      if (!description) continue;

      // The actual TWD amount charged is the last "TWD" cell's following number —
      // foreign-merchant rows repeat a TWD/amount pair (幣別/金額, then 繳款幣別/金額).
      let parsedAmount: number | null = null;
      for (let i = cells.length - 1; i >= 1; i--) {
        if (cells[i - 1] === "TWD" && /^-?[\d,]+$/.test(cells[i])) {
          parsedAmount = parseFloat(cells[i].replace(/,/g, ""));
          break;
        }
      }
      if (parsedAmount === null || isNaN(parsedAmount)) continue;
      amount = parsedAmount;

      if (cells.length > 5) {
        extra.location = cells[3];
      }
      month = parseInt(cells[0].slice(0, 2));
      day = parseInt(cells[0].slice(3, 5));
    } else {
      const m = line.match(SPACE_LINE_RE);
      if (!m) continue;
      description = m[3];
      amount = parseFloat((m[5] ?? m[4]).replace(/,/g, ""));
      if (isNaN(amount)) continue;
      month = parseInt(m[1]);
      day = parseInt(m[2]);
    }
    if (amount === 0) continue;
    // A transaction month later than the statement's closing month belongs to
    // the previous calendar year (e.g. a December charge on a January statement).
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
