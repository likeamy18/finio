// eslint-disable-next-line @typescript-eslint/no-require-imports
const { PDFParse } = require("pdf-parse") as { PDFParse: new (opts: { data: Uint8Array; password?: string }) => { getText(): Promise<{ text: string }> } };
import type { ParsedTransaction } from "@/types";
import { parseCTBC } from "./banks/ctbc";
import { parseCathay } from "./banks/cathay";
import { parseFubon } from "./banks/fubon";
import { parseSinopac } from "./banks/sinopac";
import { parseEsun } from "./banks/esun";
import { parseGeneric } from "./banks/generic";

export interface ParseResult {
  transactions: ParsedTransaction[];
  rawText: string;
  sourceName: string;
  periodStart?: Date;
  periodEnd?: Date;
}

export async function parsePdf(buffer: Buffer, password?: string): Promise<ParseResult> {
  const parser = new PDFParse({ data: new Uint8Array(buffer), ...(password ? { password } : {}) });
  const textResult = await parser.getText();
  const rawText = textResult.text;

  let result: ParseResult;

  if (rawText.includes("中國信託") || rawText.includes("CTBC")) {
    result = { ...(await parseCTBC(rawText)), rawText, sourceName: "CTBC 中國信託" };
  } else if (rawText.includes("國泰世華") || rawText.includes("Cathay United")) {
    result = { ...(await parseCathay(rawText)), rawText, sourceName: "國泰世華 Cathay" };
  } else if (rawText.includes("玉山")) {
    // Note: E.SUN's logo/header ("玉山銀行", "E.SUN") is rendered as an image in
    // the PDF template, not extractable text — match on "玉山" from the body
    // copy (e.g. "玉山信用卡", "玉山Wallet") instead.
    result = { ...(await parseEsun(rawText)), rawText, sourceName: "玉山銀行 E.Sun" };
  } else if (rawText.includes("聯邦") || rawText.includes("UB CARD")) {
    result = { ...(await parseGeneric(rawText)), rawText, sourceName: "聯邦銀行" };
  } else if (rawText.includes("台新") || rawText.includes("Taishin")) {
    result = { ...(await parseGeneric(rawText)), rawText, sourceName: "台新銀行 Taishin" };
  } else if (rawText.includes("富邦") || rawText.includes("Fubon")) {
    result = { ...(await parseFubon(rawText)), rawText, sourceName: "台北富邦 Fubon" };
  } else if (rawText.includes("永豐") || rawText.includes("SinoPac")) {
    result = { ...(await parseSinopac(rawText)), rawText, sourceName: "永豐銀行 SinoPac" };
  } else {
    result = { ...(await parseGeneric(rawText)), rawText, sourceName: "Unknown Bank" };
  }

  return result;
}
