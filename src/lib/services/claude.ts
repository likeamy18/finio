import Anthropic from "@anthropic-ai/sdk";
import type { AICategorizationResult, ParsedTransaction } from "@/types";
import { buildInsightsPrompt } from "./prompts";
import { logAiUsage } from "./aiLog";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL = "claude-sonnet-4-6";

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

export async function categorizeBatch(
  transactions: { id: number; description: string; amount: number }[],
  categoryNames: string[]
): Promise<AICategorizationResult[]> {
  if (transactions.length === 0) return [];

  const prompt = `You are categorizing financial transactions for a personal finance app in Taiwan.
Available categories: ${JSON.stringify(categoryNames)}

Return ONLY a valid JSON array (no prose, no markdown), one object per transaction:
[{"id": <int>, "category": "<exact category name from the list>", "confidence": <0.0-1.0>}]

If unsure, use "Uncategorized" with low confidence.

Transactions:
${JSON.stringify(transactions)}`;

  return withRetry(async () => {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4096,
      messages: [{ role: "user", content: prompt }],
    });

    await logAiUsage({
      promptTokens: response.usage.input_tokens ?? 0,
      completionTokens: response.usage.output_tokens,
      model: MODEL,
      purpose: "categorize",
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("No JSON array in Claude response");
    return JSON.parse(jsonMatch[0]) as AICategorizationResult[];
  });
}

export async function parsePdfText(text: string): Promise<ParsedTransaction[]> {
  const prompt = `You are parsing a Taiwan bank credit card statement. Extract every purchase/refund transaction.

Key rules for Taiwan bank statements:
1. DATES use the Republic of China (ROC) calendar. Convert: ROC year + 1911 = CE year.
   Examples: "115年6月15日" → 2026-06-15, "115/06/15" → 2026-06-15.
2. FULL-WIDTH characters (ＵＢＥＲＥＡＴＳ, ｍｏｍｏ) are just merchant names — keep them as-is.
3. SKIP these line types (they are not purchases):
   - Auto-payment / 本行自動扣繳 / 繳款小計
   - Balance summaries / 本期應繳總額 / 最低應繳金額
   - Rows with zero amount (0 元)
4. REFUNDS have negative amounts (e.g. -380).
5. Each transaction row typically contains: date, posting date, merchant, TWD amount, card last 4 digits.
   Use the FIRST date (transaction date) and the TWD amount column (不含外幣 foreign amounts).
6. If the statement is in TWD, use "TWD". If a row has a foreign currency (USD, JPY, etc.), still use
   the TWD settlement amount and note the currency as "TWD" (the bank already converted it).

Return ONLY a JSON array, no explanation, no markdown fences:
[{"date":"YYYY-MM-DD","description":"merchant name","amount":<number>,"currency":"TWD"}]

Statement text:
${text.slice(0, 20000)}`;

  return withRetry(async () => {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    await logAiUsage({
      promptTokens: response.usage.input_tokens ?? 0,
      completionTokens: response.usage.output_tokens,
      model: MODEL,
      purpose: "parse_pdf",
    });

    const responseText = response.content[0].type === "text" ? response.content[0].text : "";
    const jsonMatch = responseText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("No JSON array in Claude response");
    const raw = JSON.parse(jsonMatch[0]) as { date: string; description: string; amount: number; currency?: string }[];
    return raw.map((r) => ({
      date: new Date(r.date),
      description: r.description,
      amount: r.amount,
      currency: r.currency ?? "TWD",
      extra: {},
    }));
  });
}

export async function getInsights(summary: {
  month: string;
  totalAmount: number;
  categories: { name: string; amount: number; percentage: number }[];
  topMerchants: { description: string; total: number }[];
}): Promise<string> {
  const prompt = buildInsightsPrompt(summary);

  return withRetry(async () => {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 512,
      messages: [{ role: "user", content: prompt }],
    });

    await logAiUsage({
      promptTokens: response.usage.input_tokens ?? 0,
      completionTokens: response.usage.output_tokens,
      model: MODEL,
      purpose: "insights",
    });

    return response.content[0].type === "text" ? response.content[0].text : "";
  });
}
