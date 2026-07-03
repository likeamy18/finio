export interface ParsedTransaction {
  date: Date;
  description: string;
  amount: number;
  currency: string;
  extra: Record<string, unknown>;
}

export interface MonthlyReport {
  month: string; // YYYY-MM
  categories: { name: string; color: string; amount: number }[];
  total: number;
}

export interface CategoryBreakdown {
  id: number;
  name: string;
  color: string;
  icon: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface YoYData {
  month: string;
  currentYear: number;
  previousYear: number;
}

export interface TrendData {
  date: string;
  amount: number;
  rollingAvg: number;
}

export interface TopMerchant {
  description: string;
  total: number;
  count: number;
  avg: number;
  categoryName: string | null;
  categoryColor: string | null;
}

export interface AICategorizationResult {
  id: number;
  category: string;
  confidence: number;
}

export type SourceType = "credit_card" | "expense_app";
export type ParseStatus = "pending" | "parsed" | "error";
export type CategorySource = "keyword" | "ai" | "manual" | "csv_mapping";
export type MatchType = "contains" | "startswith" | "exact" | "regex";
