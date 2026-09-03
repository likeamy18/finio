import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parsePdf } from "@/lib/pdf/parser";
import { parseBankStatement } from "@/lib/pdf/statementParser";
import { parseCsv } from "@/lib/csv/parser";
import { categorizeTransactions } from "@/lib/services/categorizer";
import { deduplicateStatement } from "@/lib/services/deduplicator";

export async function GET() {
  const statements = await db.statement.findMany({
    orderBy: { uploadedAt: "desc" },
    include: { _count: { select: { transactions: true } } },
  });
  return NextResponse.json(statements);
}

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const filename = file.name;
  const isPdf = filename.toLowerCase().endsWith(".pdf");
  const isCsv = filename.toLowerCase().endsWith(".csv");

  if (!isPdf && !isCsv) {
    return NextResponse.json({ error: "Only PDF and CSV files are supported" }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  // For PDFs, the caller distinguishes a credit-card statement from a
  // consolidated bank account statement (綜合對帳單) — both are .pdf, but need
  // different parsers and inclusion rules, so it isn't detectable from the
  // file alone the way bank identity is.
  const pdfKind = (formData.get("pdfKind") as string | null) === "bank_statement" ? "bank_statement" : "credit_card";

  // Create statement record
  const statement = await db.statement.create({
    data: {
      sourceType: isPdf ? pdfKind : "expense_app",
      sourceName: "Unknown",
      filename,
      parseStatus: "pending",
    },
  });

  try {
    let transactions: { date: Date; description: string; amount: number; currency: string; extra: Record<string, unknown> }[];
    let sourceName: string;
    let rawText: string | undefined;
    let periodStart: Date | undefined;
    let periodEnd: Date | undefined;

    if (isPdf) {
      // Password only lives in memory during parsing and is never persisted
      const password = (formData.get("password") as string | null) || undefined;
      const result = pdfKind === "bank_statement"
        ? await parseBankStatement(buffer, password)
        : await parsePdf(buffer, password);
      transactions = result.transactions;
      sourceName = result.sourceName;
      rawText = result.rawText;
      periodStart = result.periodStart;
      periodEnd = result.periodEnd;
    } else {
      const content = buffer.toString("utf-8");
      const sourceNameFromForm = (formData.get("sourceName") as string | null) ?? "CWMoney";
      const result = await parseCsv(content, sourceNameFromForm);
      transactions = result.transactions.map((t) => ({
        ...t,
        extra: { ...t.extra },
      }));
      sourceName = result.sourceName;
    }

    // Update statement
    await db.statement.update({
      where: { id: statement.id },
      data: {
        sourceName,
        rawText,
        periodStart,
        periodEnd,
        parseStatus: "parsed",
      },
    });

    // Insert transactions
    if (transactions.length > 0) {
      await db.transaction.createMany({
        data: transactions.map((t) => {
          const extra = t.extra as { mappedCategoryId?: number | null; notes?: string };
          return {
            statementId: statement.id,
            date: t.date,
            description: t.description,
            amount: t.amount,
            currency: t.currency,
            categoryId: extra.mappedCategoryId ?? null,
            categorySource: extra.mappedCategoryId ? "csv_mapping" : null,
            notes: extra.notes ?? null,
            extra: JSON.stringify(t.extra),
          };
        }),
      });

      // Post-parse enrichment — run in a separate try-catch so a transient
      // Claude / DB error here doesn't mark the statement as failed after
      // transactions are already committed.
      try {
        await categorizeTransactions(statement.id);
        await deduplicateStatement(statement.id);
      } catch (enrichErr) {
        console.error("Post-parse enrichment failed (transactions still saved):", enrichErr);
      }
    }

    return NextResponse.json({
      statement: { id: statement.id, sourceName, filename },
      transactionCount: transactions.length,
    });
  } catch (err) {
    await db.statement.update({
      where: { id: statement.id },
      data: { parseStatus: "error", parseError: String(err) },
    });
    console.error("Statement upload error:", err);
    const isPasswordError = /password|encrypt|decrypt|protected/i.test(String(err));
    return NextResponse.json(
      { error: isPasswordError ? "password" : "解析失敗" },
      { status: 500 }
    );
  }
}
