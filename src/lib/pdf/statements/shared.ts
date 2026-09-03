import type { ParsedTransaction } from "@/types";

export interface LedgerRow {
  date: Date;
  description: string;
  amount: number; // positive = money left the account (支出); negative = money came in (收入)
  balance: number;
}

// Credit-card auto-payments are already captured line-item by line-item via
// the credit-card statement import — recording the lump-sum bank payment here
// too would double-count it. ATM withdrawals become cash, and cash spending
// is meant to be tracked via the budgeting-app CSV import instead — recording
// the withdrawal itself here would double-count that too, once the cash is spent.
const EXCLUDE_KEYWORDS = ["信用卡", "提款"];

// Parses a generic Taiwanese bank passbook-style ledger table:
//   [帳號] 日期 摘要 [支出|收入] 餘額     (tab-separated)
// A row's own withdrawal/deposit column isn't safe to key off directly — when
// 摘要 wraps to two lines, pdf-parse can re-order the wrapped second line to
// land after the amount cell instead of before it (observed on a real Fubon
// statement: "信用卡轉 5,457.00 台北富邦信用卡款 140.00" — description text on
// both sides of the amount). So direction and amount are both derived from the
// delta between consecutive rows' running balance instead of column position.
// Masked account/reference numbers (any cell containing "*") are dropped
// rather than folded into the description; a headerless "<masked-acct> <balance>"
// line (no date) marks the start of a new account block and resets the
// running-balance baseline so it isn't diffed against the previous account's balance.
export function parseLedgerLines(text: string): LedgerRow[] {
  const rows: LedgerRow[] = [];
  let prevBalance: number | undefined;

  const toNumber = (cell: string) => parseFloat(cell.replace(/^\$/, "").replace(/,/g, ""));
  const isNumeric = (cell: string) => /^-?\d+(\.\d+)?$/.test(cell.replace(/^\$/, "").replace(/,/g, ""));

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;

    const cells = line.split("\t").map((c) => c.trim()).filter((c) => c !== "");
    const dateCellIdx = cells.findIndex((c) => /\d{4}\/\d{2}\/\d{2}/.test(c));

    if (dateCellIdx === -1) {
      // New-account marker: masked account number + a single balance figure, no date.
      const numericCells = cells.filter((c) => isNumeric(c));
      if (cells.some((c) => c.includes("*")) && numericCells.length === 1) {
        prevBalance = toNumber(numericCells[0]);
      }
      continue;
    }

    const dateMatch = cells[dateCellIdx].match(/(\d{4})\/(\d{2})\/(\d{2})/);
    if (!dateMatch) continue;

    const descParts: string[] = [];
    const numbers: number[] = [];
    for (const cell of cells.slice(dateCellIdx + 1)) {
      if (cell.includes("*")) continue;
      if (isNumeric(cell)) {
        numbers.push(toNumber(cell));
      } else {
        descParts.push(cell);
      }
    }
    if (numbers.length === 0) continue;

    const balance = numbers[numbers.length - 1];
    if (prevBalance !== undefined) {
      const delta = balance - prevBalance;
      if (delta !== 0) {
        rows.push({
          date: new Date(parseInt(dateMatch[1]), parseInt(dateMatch[2]) - 1, parseInt(dateMatch[3])),
          description: descParts.join(" ").trim(),
          amount: -delta,
          balance,
        });
      }
    }
    prevBalance = balance;
  }

  return rows;
}

export function toExpenseTransactions(rows: LedgerRow[], bank: string): ParsedTransaction[] {
  return rows
    .filter((r) => r.amount > 0 && !EXCLUDE_KEYWORDS.some((kw) => r.description.includes(kw)))
    .map((r) => ({
      date: r.date,
      description: r.description || "(無摘要)",
      amount: r.amount,
      currency: "TWD",
      extra: { bank, statementKind: "bank_statement" },
    }));
}
