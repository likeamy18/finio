"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate, formatCurrency, parseJsonSafe } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Brain, Loader2 } from "lucide-react";
import type { Category, Transaction, Statement } from "@/generated/prisma/client";

type TxnWithRelations = Transaction & {
  category: Category | null;
  statement: Pick<Statement, "sourceName" | "sourceType">;
};

interface Props {
  transactions: TxnWithRelations[];
  categories: Category[];
  total: number;
  page: number;
  pageSize: number;
}

export function TransactionTable({ transactions, categories, total, page, pageSize }: Props) {
  const router = useRouter();
  const [aiLoading, setAiLoading] = useState(false);
  const totalPages = Math.ceil(total / pageSize);

  async function runAiCategorize() {
    setAiLoading(true);
    try {
      const res = await fetch("/api/transactions/categorize-ai", { method: "POST" });
      const data = await res.json() as { keywordMatched?: number; aiProcessed?: number };
      toast.success(`Categorized: ${data.keywordMatched ?? 0} by rules, ${data.aiProcessed ?? 0} by AI`);
      router.refresh();
    } catch {
      toast.error("AI categorization failed");
    } finally {
      setAiLoading(false);
    }
  }

  async function updateCategory(txnId: number, categoryId: string | null) {
    const catId = !categoryId || categoryId === "none" ? null : parseInt(categoryId);
    const res = await fetch(`/api/transactions/${txnId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoryId: catId }),
    });
    if (res.ok) router.refresh();
    else toast.error("Failed to update category");
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Showing {((page - 1) * pageSize) + 1}–{Math.min(page * pageSize, total)} of {total.toLocaleString()}
        </p>
        <button
          onClick={runAiCategorize}
          disabled={aiLoading}
          className="flex items-center gap-1.5 text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded-md hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {aiLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Brain className="h-3 w-3" />}
          Categorize with AI
        </button>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="divide-y">
            {transactions.map((txn) => {
              const tags = parseJsonSafe<string[]>(txn.tags, []);
              const isLowConfidence = tags.includes("low-confidence");

              return (
                <div
                  key={txn.id}
                  className={`flex items-center justify-between px-4 py-3 gap-3 ${txn.isDuplicate ? "opacity-50" : ""}`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: txn.category?.color ?? "#9ca3af" }}
                    />
                    <div className="min-w-0">
                      <p className={`text-sm font-medium truncate ${txn.isDuplicate ? "line-through" : ""}`}>
                        {txn.description}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="text-xs text-muted-foreground">{formatDate(txn.date)}</p>
                        <span className="text-xs text-muted-foreground">·</span>
                        <p className="text-xs text-muted-foreground">{txn.statement.sourceName}</p>
                        {txn.isDuplicate && <Badge variant="outline" className="text-[10px] py-0 text-orange-500 border-orange-300">duplicate</Badge>}
                        {isLowConfidence && <Badge variant="outline" className="text-[10px] py-0 text-amber-500 border-amber-300">low confidence</Badge>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Select
                      value={txn.categoryId ? String(txn.categoryId) : "none"}
                      onValueChange={(v) => updateCategory(txn.id, v)}
                    >
                      <SelectTrigger className="h-7 text-xs w-36 border-dashed">
                        <SelectValue>
                          {txn.category ? (
                            <span>{txn.category.icon} {txn.category.name}</span>
                          ) : (
                            <span className="text-muted-foreground">Uncategorized</span>
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— None —</SelectItem>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.icon} {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <span className={`text-sm font-medium tabular-nums w-20 text-right ${txn.amount < 0 ? "text-emerald-600" : ""}`}>
                      {txn.amount < 0 ? "+" : ""}{formatCurrency(Math.abs(txn.amount))}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <a
            href={`?page=${page - 1}`}
            className={`p-1.5 rounded hover:bg-accent transition-colors ${page <= 1 ? "pointer-events-none opacity-30" : ""}`}
          >
            <ChevronLeft className="h-4 w-4" />
          </a>
          <span className="text-sm">Page {page} of {totalPages}</span>
          <a
            href={`?page=${page + 1}`}
            className={`p-1.5 rounded hover:bg-accent transition-colors ${page >= totalPages ? "pointer-events-none opacity-30" : ""}`}
          >
            <ChevronRight className="h-4 w-4" />
          </a>
        </div>
      )}
    </div>
  );
}
