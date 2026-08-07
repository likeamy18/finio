// eslint-disable-next-line @typescript-eslint/no-require-imports
const { PDFParse } = require("pdf-parse") as { PDFParse: new (opts: { data: Uint8Array; password?: string }) => { getText(): Promise<{ text: string }> } };
import type { ParsedTransaction } from "@/types";
import { parseFubonStatement } from "./statements/fubon";
import { parseTaishinStatement } from "./statements/taishin";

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
// CTBC (中國信託) and Cathay (國泰世華) are not wired in yet:
// - CTBC's statement PDF uses an embedded font whose glyphs have no usable
//   ToUnicode mapping, so pdf-parse extracts dates/amounts/balances fine but
//   drops every Chinese 摘要 (transaction description) entirely — verified
//   against a real statement. Without any description text there's no way to
//   apply the credit-card-payment / ATM-withdrawal exclusion rules, so
//   wiring it up would silently import things that should be filtered out.
// - Cathay has no sample statement to build or verify a parser against yet.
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
  } else {
    result = { transactions: [] };
    sourceName = "Unknown Bank";
  }

  return { ...result, rawText, sourceName };
}
