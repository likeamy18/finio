// Shared prompt text between claude.ts and gemini.ts so the primary (Claude) and
// fallback (Gemini) paths for the same feature can't drift apart in behavior.

export function buildInsightsPrompt(summary: {
  month: string;
  totalAmount: number;
  categories: { name: string; amount: number; percentage: number }[];
  topMerchants: { description: string; total: number }[];
}): string {
  return `You are a friendly financial advisor analyzing monthly spending data for a user in Taiwan.

Spending summary for ${summary.month}:
- Total: NT$${summary.totalAmount.toLocaleString()}
- By category: ${JSON.stringify(summary.categories)}
- Top merchants: ${JSON.stringify(summary.topMerchants)}

Provide exactly 3 specific, actionable bullet points in Traditional Chinese (繁體中文) about their spending.
Be specific with numbers. Be encouraging but honest. Focus on patterns worth noting.
Format: Start each bullet with "• "`;
}
