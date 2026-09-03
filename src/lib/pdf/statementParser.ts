// eslint-disable-next-line @typescript-eslint/no-require-imports
const { PDFParse } = require("pdf-parse") as {
  PDFParse: new (opts: { data: Uint8Array; password?: string }) => {
    getText(): Promise<{ text: string }>;
    getScreenshot(params?: { desiredWidth?: number }): Promise<{ pages: { data: Uint8Array }[] }>;
  };
};
import type { ParsedTransaction } from "@/types";
import { parseFubonStatement } from "./statements/fubon";
import { parseTaishinStatement } from "./statements/taishin";
import { parseLedgerLines, toExpenseTransactions } from "./statements/shared";
import { parseLedgerText, parseLedgerImages } from "@/lib/services/gemini";

export interface StatementParseResult {
  transactions: ParsedTransaction[];
  rawText: string;
  sourceName: string;
  periodStart?: Date;
  periodEnd?: Date;
}

// Dispatcher for 綜合對帳單 (consolidated bank account statement) PDFs — a
// separate document type from the credit-card statements in ./parser.ts.
//
// CTBC (中國信託) needs a dedicated path, not the generic fallbacks below:
// its statement PDF uses an embedded font whose glyphs have no usable
// ToUnicode mapping, so pdf-parse extracts dates/amounts/balances fine but
// drops every Chinese 摘要 (transaction description) entirely — verified
// against a real statement (dates/amounts extract as real text; only the
// CJK glyphs vanish, while ASCII fragments in the same row extract fine —
// the glyphs render correctly on screen, there's just no table mapping them
// to Unicode for text extraction to use). Since the description text was
// never recoverable as text, parseLedgerText's text-based fallback can't
// rescue it either — this instead renders each page as an image and reads
// the transaction table visually via parseLedgerImages (Gemini vision).
//
// Every other bank falls through to two generic fallbacks, cheapest first:
// 1. parseLedgerLines/toExpenseTransactions (./statements/shared.ts) — Fubon
//    and Taishin below are themselves just this same shared parser plus a
//    one-line period-label regex, so most other banks' passbook-style ledger
//    tables (date / 摘要 / 支出|收入 / 餘額) likely already work here for free.
// 2. parseLedgerText (Gemini, ../services/gemini.ts) — only tried if the shared
//    parser finds zero rows, i.e. the table structure didn't match. Runs on
//    Gemini rather than Claude so this fallback works on Gemini's free tier
//    without needing a funded Anthropic Console workspace.
export async function parseBankStatement(buffer: Buffer, password?: string): Promise<StatementParseResult> {
  const parser = new PDFParse({ data: new Uint8Array(buffer), ...(password ? { password } : {}) });
  const textResult = await parser.getText();
  const rawText = textResult.text;

  let result: Omit<StatementParseResult, "rawText" | "sourceName">;
  let sourceName: string;

  if (rawText.includes("台北富邦") || rawText.includes("Fubon")) {
    result = await parseFubonStatement(rawText);
    sourceName = "台北富邦 Fubon";
  } else if (rawText.includes("台新銀行") || rawText.includes("Taishin")) {
    result = await parseTaishinStatement(rawText);
    sourceName = "台新銀行 Taishin";
  } else if (rawText.includes("中國信託") || rawText.toLowerCase().includes("ctbcbank")) {
    // "中國信託"/"CTBC" often aren't in the extracted text at all — the bank
    // name is rendered as an image on real statements — but the customer-service
    // URL (ctbcbank.com) reliably survives extraction.
    sourceName = "中國信託 CTBC";
    try {
      const { pages } = await parser.getScreenshot({ desiredWidth: 1600 });
      result = { transactions: await parseLedgerImages(pages.map((p) => p.data)) };
    } catch (err) {
      console.error("CTBC vision fallback failed:", err);
      result = { transactions: [] };
    }
  } else {
    sourceName = "Unknown Bank";
    const rows = parseLedgerLines(rawText);
    if (rows.length > 0) {
      result = { transactions: toExpenseTransactions(rows, sourceName) };
    } else {
      try {
        result = { transactions: await parseLedgerText(rawText) };
      } catch (err) {
        console.error("Generic ledger AI parse failed:", err);
        result = { transactions: [] };
      }
    }
  }

  return { ...result, rawText, sourceName };
}
