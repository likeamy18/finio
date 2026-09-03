import { db } from "@/lib/db";

// Usage/cost visibility for every AI call, across both providers (Claude and
// the Gemini fallbacks) — so "which feature is burning through the API credit
// balance" is a query against AiLog instead of a guessing game.
export async function logAiUsage(params: {
  promptTokens: number;
  completionTokens: number;
  model: string;
  purpose: string;
  transactionId?: number;
}) {
  try {
    await db.aiLog.create({
      data: {
        transactionId: params.transactionId ?? null,
        promptTokens: params.promptTokens,
        completionTokens: params.completionTokens,
        model: params.model,
        purpose: params.purpose,
      },
    });
  } catch (err) {
    // Logging failures must never break the actual AI feature.
    console.error("Failed to log AI usage:", err);
  }
}
