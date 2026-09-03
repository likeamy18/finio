import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import type { ParsedTransaction } from "@/types";
import { buildInsightsPrompt } from "./prompts";
import { logAiUsage } from "./aiLog";

const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = "gemini-3.6-flash";

async function logUsage(response: GenerateContentResponse, purpose: string) {
  await logAiUsage({
    promptTokens: response.usageMetadata?.promptTokenCount ?? 0,
    completionTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
    model: MODEL,
    purpose,
  });
}

async function withRetry<T>(fn: () => Promise<T>, retries = 3): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === retries - 1) throw err;
      const delay = Math.pow(2, i) * 1000;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw new Error("unreachable");
}

function extractJsonArray(responseText: string): { date: string; description: string; amount: number; currency?: string }[] {
  const jsonMatch = responseText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error("No JSON array in Gemini response");
  return JSON.parse(jsonMatch[0]);
}

function toParsedTransactions(raw: { date: string; description: string; amount: number; currency?: string }[]): ParsedTransaction[] {
  return raw.map((r) => {
    const [y, m, d] = r.date.split("-").map(Number);
    return {
      date: new Date(y, m - 1, d),
      description: r.description,
      amount: r.amount,
      currency: r.currency ?? "TWD",
      extra: { bank: "Unknown", statementKind: "bank_statement" },
    };
  });
}

// Shared rules for both the text- and image-based ledger fallbacks below —
// kept as one string so the two prompts can't drift apart on the exclusion rules.
const LEDGER_RULES = `Key rules for these statements:
1. DATES may be Gregorian (YYYY/MM/DD) or use the Republic of China (ROC) calendar.
   Convert: ROC year + 1911 = CE year. Examples: "115年6月15日" → 2026-06-15, "115/06/15" → 2026-06-15.
2. Each row typically has: date, 摘要 (description), a withdrawal (支出) or deposit (收入)
   amount, and a running 餘額 (balance) column.
3. Only extract rows where money LEFT the account (支出/提款/轉出/扣款) — these are spending.
   SKIP rows where money came IN (收入/存入/轉入/利息) — those are not expenses.
4. SKIP these row types entirely even though money left the account:
   - Any payment toward a credit card bill — not just rows literally containing 信用卡, but also
     phrasing like "OO卡扣款"/"OO卡扣款用"/"OO卡帳款" where "OO卡" names a specific bank's credit
     card (e.g. "富邦卡扣款用", "國泰卡帳款", even a cross-bank transfer whose purpose is clearly
     funding that payment). These are already captured via that bank's own credit-card statement
     import, so including them here double-counts the same payment. Don't over-apply this: a
     transit/stored-value card top-up (e.g. "悠遊卡加值") is not a credit card payment and should
     stay included.
   - 提款 (ATM cash withdrawal) — the withdrawal itself isn't spending; the cash gets tracked
     when it's actually spent, via a separate import.
   - Header/summary/subtotal rows that aren't a real transaction.
5. Masked account/reference numbers (containing *) are not part of the description — drop them.
6. Amounts should be positive numbers (the amount that left the account).

Return ONLY a JSON array, no explanation, no markdown fences:
[{"date":"YYYY-MM-DD","description":"merchant or payee name","amount":<positive number>,"currency":"TWD"}]`;

// AI fallback for consolidated bank account statements (綜合對帳單) whose passbook-style
// ledger table doesn't match the shared generic parser (see ../pdf/statements/shared.ts).
// Runs on the Gemini free tier rather than the Anthropic API so this fallback doesn't
// require a funded Anthropic Console workspace — see ../pdf/statementParser.ts for the
// dispatcher that decides when this gets called.
export async function parseLedgerText(text: string): Promise<ParsedTransaction[]> {
  const prompt = `You are parsing a Taiwan bank consolidated account statement (綜合對帳單), a
passbook-style ledger — not a credit card statement.

${LEDGER_RULES}

Statement text:
${text.slice(0, 20000)}`;

  return withRetry(async () => {
    const response = await client.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: { responseMimeType: "application/json" },
    });
    await logUsage(response, "parse_ledger_text");
    return toParsedTransactions(extractJsonArray(response.text ?? ""));
  });
}

// Some banks' PDFs (e.g. CTBC) embed a font with no ToUnicode mapping for its
// Chinese glyphs: the glyphs render correctly on screen/print, but pdf-parse's
// text-layer extraction can't decode them — dates/amounts/balances (which use
// a normal ASCII font) extract fine, but every 摘要 comes out blank or as a
// masked reference number. There's no text-based fix since the description
// text was never recoverable as text to begin with — this reads the page
// visually instead, the same way a human would, via Gemini's vision input.
// One call per rendered page (see ../pdf/statementParser.ts for how pages are
// rendered) rather than one call for the whole statement, since a multi-page
// PDF's images can't be concatenated into a single request the way text can.
export async function parseLedgerImages(pageImages: Uint8Array[]): Promise<ParsedTransaction[]> {
  const prompt = `You are looking at a photo/screenshot of one page of a Taiwan bank consolidated
account statement (綜合對帳單), a passbook-style ledger — not a credit card statement. Read the
transaction table directly from the image. If this page has no transaction table (e.g. it's a
cover page, summary, or legal disclaimer text), return an empty array.

${LEDGER_RULES}`;

  const results: ParsedTransaction[] = [];
  for (const image of pageImages) {
    const transactions = await withRetry(async () => {
      const response = await client.models.generateContent({
        model: MODEL,
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }, { inlineData: { mimeType: "image/png", data: Buffer.from(image).toString("base64") } }],
          },
        ],
        config: { responseMimeType: "application/json" },
      });
      await logUsage(response, "parse_ledger_images");
      return toParsedTransactions(extractJsonArray(response.text ?? ""));
    });
    results.push(...transactions);
  }
  return results;
}

// Fallback for the monthly spending-insights summary — used when Claude's getInsights
// (../services/claude.ts) fails, e.g. the Anthropic Console workspace credit runs out.
// See ../../app/api/reports/insights/route.ts for the try-Claude-then-Gemini order.
export async function getInsights(summary: {
  month: string;
  totalAmount: number;
  categories: { name: string; amount: number; percentage: number }[];
  topMerchants: { description: string; total: number }[];
}): Promise<string> {
  const response = await client.models.generateContent({
    model: MODEL,
    contents: buildInsightsPrompt(summary),
  });
  await logUsage(response, "insights");
  return response.text ?? "";
}
