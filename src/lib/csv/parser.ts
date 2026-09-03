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

// Repairs "double-encoded" UTF-8 — bytes that got misread as Latin-1 and
// re-encoded, an artifact some export tools produce. Only applied when doing
// so measurably increases valid CJK content with no decode errors, so a file
// that's already correct UTF-8 is left untouched.
function repairMojibake(text: string): string {
  try {
    const reDecoded = Buffer.from(text, "latin1").toString("utf-8");
    if (reDecoded.includes("�")) return text;
    const countCjk = (s: string) => (s.match(/[一-鿿]/g) ?? []).length;
    return countCjk(reDecoded) > countCjk(text) ? reDecoded : text;
  } catch {
    return text;
  }
}

// Many budgeting apps' own category labels already say exactly what Finio's
// category is (or something close enough) — matching those directly means a
// fresh import doesn't leave everything Uncategorized while waiting on
// keyword rules or an AI pass. Exact (case-insensitive) name matches are
// tried first; this table only covers well-established synonyms beyond that.
export const CATEGORY_ALIASES: Record<string, string> = {
  gym: "Fitness",
  phone: "Internet & Mobile",
  health: "Health & Medical",
  utilities: "Utilities & Bills",
  clothing: "Clothing & Accessories",
  baby: "Baby & Kids",
  hostel: "Hotels",
  housing: "Home",
  transportation: "Transport",
  food: "Food & Dining",
  flight: "Flights",
  coffee: "Coffee & Tea",
};

// Resolves an external category name to a Finio categoryId by exact name or
// known alias, caching the result (including misses, as null) in mappingMap
// so repeated rows for the same external category and the mapping-table
// upsert below don't redo the lookup.
export function resolveCategoryId(
  externalCategory: string,
  mappingMap: Map<string, number | null>,
  categoriesByName: Map<string, number>
): number | null {
  if (mappingMap.has(externalCategory)) return mappingMap.get(externalCategory) ?? null;
  const lower = externalCategory.toLowerCase();
  const aliasTarget = CATEGORY_ALIASES[lower];
  const resolved =
    categoriesByName.get(lower) ??
    (aliasTarget ? categoriesByName.get(aliasTarget.toLowerCase()) : undefined) ??
    null;
  mappingMap.set(externalCategory, resolved);
  return resolved;
}

function parseMonnyDate(str: string): Date {
  const m = str.trim().match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (!m) return new Date();
  return new Date(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]));
}

// Monny exports a multi-section report (annual/monthly/category summaries)
// followed by a "Details" transaction table — not a flat CSV, so it needs its
// own row-extraction pass rather than the header-based formats below.
// Positive amounts are income (Monny tracks both); Finio is expense-only, so
// only negative rows are imported. A zero-amount row can still be a real
// expense if Monny recorded it as a shared/advance payment — the actual
// self-burden figure then only appears in the description as "墊付負擔$N".
const MONNY_ADVANCE_NOTE = /墊付負擔\s*\$?\s*([\d,]+)/;

// Several of Monny's own category labels are identical (or near-identical) to
// one of Finio's *parent* categories (Food, Travel, Entertainment, Health,
// Transportation, Utilities) — the generic name/alias match in
// resolveCategoryId would happily bucket them there, trading "uncategorized"
// for a vague parent-level label instead of the right child. These are left
// unmapped so the post-import keyword categorizer can split each transaction
// into a specific child from its actual description; a couple of others get
// a direct override where the obvious name match is simply the wrong answer.
const MONNY_FORCE_UNMAPPED = new Set(["Health", "Transportation", "Entertainment", "Beauty"]);

// "Food" and "Rent" are each dominant/confident enough to split directly by
// description rather than leave for the keyword categorizer: Monny's "Food"
// logging is either a delivery-app order or dining out, and this user's
// "Rent" entries turned out to all be utility bills (電費/水費), not rent.
const MONNY_ROW_SPLITS: { externalCategory: string; keyword: RegExp; target: string }[] = [
  { externalCategory: "Food", keyword: /ubereats|foodpanda|熊貓|優步/i, target: "Food Delivery" },
  { externalCategory: "Rent", keyword: /電費/, target: "Electricity" },
  { externalCategory: "Rent", keyword: /水費/, target: "Water & Gas" },
];
const MONNY_ROW_SPLIT_DEFAULTS: Record<string, string> = {
  Food: "Restaurants",
  Rent: "Rent",
};

const MONNY_CATEGORY_OVERRIDES: Record<string, string> = {
  Utilities: "Home", // Monny logs household cleaning supplies here, not bill payments
  Travel: "Hotels", // only data seen so far is a whole-house/villa rental deposit
};

function resolveMonnyCategoryId(
  externalCategory: string,
  mappingMap: Map<string, number | null>,
  categoriesByName: Map<string, number>
): number | null {
  if (mappingMap.has(externalCategory)) return mappingMap.get(externalCategory) ?? null;

  const override = MONNY_CATEGORY_OVERRIDES[externalCategory];
  if (override) {
    const resolved = categoriesByName.get(override.toLowerCase()) ?? null;
    mappingMap.set(externalCategory, resolved);
    return resolved;
  }
  if (MONNY_FORCE_UNMAPPED.has(externalCategory)) {
    mappingMap.set(externalCategory, null);
    return null;
  }
  return resolveCategoryId(externalCategory, mappingMap, categoriesByName);
}

async function parseMonny(
  content: string,
  sourceName: string
): Promise<{ transactions: ParsedTransaction[]; externalCategories: string[] }> {
  const rows = Papa.parse<string[]>(content, { skipEmptyLines: false }).data;

  const detailsHeaderIdx = rows.findIndex(
    (r) => r[0]?.trim() === "Date" && r[1]?.trim() === "Category" && r[2]?.trim() === "Amount"
  );
  if (detailsHeaderIdx === -1) return { transactions: [], externalCategories: [] };

  const mappings = await db.categoryMapping.findMany({ where: { sourceName }, include: { category: true } });
  // Only seed already-resolved mappings — a persisted null just means no match
  // was found last time, and improvements to alias matching should get to retry it.
  const mappingMap = new Map(mappings.filter((m) => m.categoryId != null).map((m) => [m.externalCategory, m.categoryId]));
  const categoriesByName = new Map(
    (await db.category.findMany({ select: { id: true, name: true } })).map((c) => [c.name.toLowerCase(), c.id])
  );

  const transactions: ParsedTransaction[] = [];
  const externalCategories = new Set<string>();

  for (const row of rows.slice(detailsHeaderIdx + 1)) {
    const [dateStr, categoryRaw, amountStr, , descriptionRaw] = row;
    if (!dateStr) continue;

    const rawAmount = parseAmount(amountStr ?? "0");
    let amount: number;
    if (rawAmount < 0) {
      amount = Math.abs(rawAmount);
    } else if (rawAmount === 0) {
      const noteMatch = (descriptionRaw ?? "").match(MONNY_ADVANCE_NOTE);
      if (!noteMatch) continue;
      amount = parseFloat(noteMatch[1].replace(/,/g, ""));
      if (!amount) continue;
    } else {
      continue; // positive = income; not tracked
    }

    const externalCategory = (categoryRaw ?? "").trim();
    const descLines = (descriptionRaw ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
    const description = descLines[0] || externalCategory || "(unlabeled)";
    const notes = descLines.slice(1).join(" / ") || undefined;

    if (externalCategory) externalCategories.add(externalCategory);

    let mappedCategoryId: number | null;
    if (!externalCategory) {
      mappedCategoryId = null;
    } else if (mappingMap.has(externalCategory)) {
      mappedCategoryId = mappingMap.get(externalCategory) ?? null; // respect an existing (or previously auto-resolved) mapping
    } else if (MONNY_ROW_SPLIT_DEFAULTS[externalCategory]) {
      const split = MONNY_ROW_SPLITS.find((s) => s.externalCategory === externalCategory && s.keyword.test(description));
      const targetName = split ? split.target : MONNY_ROW_SPLIT_DEFAULTS[externalCategory];
      mappedCategoryId = categoriesByName.get(targetName.toLowerCase()) ?? null;
    } else {
      mappedCategoryId = resolveMonnyCategoryId(externalCategory, mappingMap, categoriesByName);
    }

    transactions.push({
      date: parseMonnyDate(dateStr),
      description,
      amount,
      currency: "TWD",
      extra: { original_category: externalCategory, format: "monny", mappedCategoryId, notes },
    });
  }

  for (const cat of externalCategories) {
    await db.categoryMapping.upsert({
      where: { sourceName_externalCategory: { sourceName, externalCategory: cat } },
      update: {},
      create: { sourceName, externalCategory: cat, categoryId: mappingMap.get(cat) ?? null },
    });
  }

  return { transactions, externalCategories: [...externalCategories] };
}

export async function parseCsv(
  content: string,
  sourceName: string
): Promise<{ transactions: ParsedTransaction[]; externalCategories: string[]; sourceName: string }> {
  // Handle BOM
  const cleaned = repairMojibake(content.replace(/^﻿/, ""));

  if (cleaned.includes("Monny Report")) {
    const result = await parseMonny(cleaned, "Monny");
    return { ...result, sourceName: "Monny" };
  }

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
  const mappingMap = new Map(mappings.filter((m) => m.categoryId != null).map((m) => [m.externalCategory, m.categoryId]));
  const categoriesByName = new Map(
    (await db.category.findMany({ select: { id: true, name: true } })).map((c) => [c.name.toLowerCase(), c.id])
  );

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

    // Look up category mapping (falls back to matching Finio's own category names/aliases)
    const mappedCategoryId = externalCategory ? resolveCategoryId(externalCategory, mappingMap, categoriesByName) : null;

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

  // Register unknown categories in mapping table (auto-resolved ones keep their
  // match; anything else is left null for the user to fill in via Settings)
  for (const cat of externalCategories) {
    await db.categoryMapping.upsert({
      where: { sourceName_externalCategory: { sourceName, externalCategory: cat } },
      update: {},
      create: { sourceName, externalCategory: cat, categoryId: mappingMap.get(cat) ?? null },
    });
  }

  return { transactions, externalCategories: [...externalCategories], sourceName };
}
