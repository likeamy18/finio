import Papa from "papaparse";
import { db } from "@/lib/db";
import type { ParsedTransaction } from "@/types";

interface CsvRow {
  [key: string]: string;
}

function detectFormat(headers: string[]): "cwmoney" | "moneywiz" | "generic" {
  const h = new Set(headers.map((h) => h.trim()));
  if (h.has("日期") && h.has("金額") && h.has("類別")) return "cwmoney";
  if (h.has("Date") && h.has("Amount") && h.has("Category")) return "moneywiz";
  return "generic";
}

function parseAmount(str: string): number {
  if (!str) return 0;
  const cleaned = str.replace(/[$,\s]/g, "").replace(/[()]/g, (m) => (m === "(" ? "-" : ""));
  return parseFloat(cleaned) || 0;
}

function parseDate(str: string): Date {
  if (!str) return new Date();
  // Try common formats: YYYY/MM/DD, YYYY-MM-DD, MM/DD/YYYY
  const normalized = str.trim().replace(/\//g, "-");
  const d = new Date(normalized);
  if (!isNaN(d.getTime())) return d;
  return new Date();
}

export async function parseCsv(
  content: string,
  sourceName: string
): Promise<{ transactions: ParsedTransaction[]; externalCategories: string[] }> {
  // Handle BOM
  const cleaned = content.replace(/^﻿/, "");

  const result = Papa.parse<CsvRow>(cleaned, {
    header: true,
    skipEmptyLines: true,
  });

  if (result.errors.length > 0 && result.data.length === 0) {
    throw new Error(`CSV parse error: ${result.errors[0].message}`);
  }

  const headers = result.meta.fields ?? [];
  const format = detectFormat(headers);

  const transactions: ParsedTransaction[] = [];
  const externalCategories = new Set<string>();

  // Load existing mappings for this source
  const mappings = await db.categoryMapping.findMany({
    where: { sourceName },
    include: { category: true },
  });
  const mappingMap = new Map(mappings.map((m) => [m.externalCategory, m.categoryId]));

  for (const row of result.data) {
    let date: Date;
    let description: string;
    let amount: number;
    let externalCategory: string = "";
    let account: string = "";

    if (format === "cwmoney") {
      date = parseDate(row["日期"] ?? "");
      description = (row["備忘錄"] ?? row["描述"] ?? "").trim();
      amount = Math.abs(parseAmount(row["金額"] ?? "0"));
      externalCategory = (row["類別"] ?? "").trim();
      account = (row["帳戶"] ?? "").trim();
      // Skip income rows (CWMoney: negative amount = income for expense tracking)
      if (parseAmount(row["金額"] ?? "0") < 0) continue;
    } else if (format === "moneywiz") {
      date = parseDate(row["Date"] ?? "");
      description = (row["Description"] ?? row["Payee"] ?? "").trim();
      const raw = parseAmount(row["Amount"] ?? "0");
      amount = Math.abs(raw);
      // MoneyWiz: negative = expense
      if (raw > 0) continue;
      externalCategory = (row["Category"] ?? "").trim();
      account = (row["Account"] ?? "").trim();
    } else {
      // Generic: best-effort
      const dateField = headers.find((h) => h.toLowerCase().includes("date")) ?? headers[0];
      const descField = headers.find((h) => h.toLowerCase().includes("desc") || h.toLowerCase().includes("memo")) ?? headers[1];
      const amtField = headers.find((h) => h.toLowerCase().includes("amount") || h.toLowerCase().includes("金額")) ?? headers[2];
      const catField = headers.find((h) => h.toLowerCase().includes("cat") || h.toLowerCase().includes("類別"));

      date = parseDate(row[dateField] ?? "");
      description = (row[descField] ?? "").trim();
      const raw = parseAmount(row[amtField] ?? "0");
      amount = Math.abs(raw);
      externalCategory = catField ? (row[catField] ?? "").trim() : "";
    }

    if (!description || amount === 0) continue;

    if (externalCategory) externalCategories.add(externalCategory);

    // Look up category mapping
    const mappedCategoryId = externalCategory ? mappingMap.get(externalCategory) ?? null : null;

    transactions.push({
      date,
      description,
      amount,
      currency: "TWD",
      extra: {
        original_category: externalCategory,
        account,
        format,
        mappedCategoryId,
      },
    });
  }

  // Register unknown categories in mapping table (with null categoryId for user to fill in later)
  for (const cat of externalCategories) {
    await db.categoryMapping.upsert({
      where: { sourceName_externalCategory: { sourceName, externalCategory: cat } },
      update: {},
      create: { sourceName, externalCategory: cat, categoryId: null },
    });
  }

  return { transactions, externalCategories: [...externalCategories] };
}
