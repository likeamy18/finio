"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { AddTransactionDialog } from "@/components/transactions/AddTransactionDialog";
import { AdvanceDialog } from "@/components/transactions/AdvanceDialog";
import { formatDate, formatCurrency, parseJsonSafe } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Brain, Loader2, Trash2 } from "lucide-react";
import type { Category, Transaction, Statement } from "@/generated/prisma/client";

type TxnWithRelations = Transaction & {
  category: Category | null;
  statement: Pick<Statement, "sourceName" | "sourceType"> | null;
};

const MANUAL_PAYMENT_LABELS: Record<string, string> = {
  credit_card: "信用卡（手動）",
  cash: "現金",
  bank_transfer: "匯款",
  other: "其他",
};

const NECESSITY_LABELS: Record<string, string> = {
  essential: "必要消費",
  discretionary: "非必要消費",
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
  const [confirmingDelete, setConfirmingDelete] = useState<TxnWithRelations | null>(null);
  const [deleting, setDeleting] = useState(false);
  const totalPages = Math.ceil(total / pageSize);

  async function handleDelete() {
    if (!confirmingDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/transactions/${confirmingDelete.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("failed");
      toast.success("已刪除交易");
      setConfirmingDelete(null);
      router.refresh();
    } catch {
      toast.error("刪除失敗，請再試一次");
    } finally {
      setDeleting(false);
    }
  }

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

  async function updateNecessity(txnId: number, necessity: string | null) {
    const res = await fetch(`/api/transactions/${txnId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ necessity: !necessity || necessity === "unset" ? null : necessity }),
    });
    if (res.ok) router.refresh();
    else toast.error("Failed to update tag");
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Showing {((page - 1) * pageSize) + 1}–{Math.min(page * pageSize, total)} of {total.toLocaleString()}
        </p>
        <div className="flex items-center gap-2">
          <AddTransactionDialog categories={categories} />
          <button
            onClick={runAiCategorize}
            disabled={aiLoading}
            className="flex items-center gap-1.5 text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded-md hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {aiLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Brain className="h-3 w-3" />}
            Categorize with AI
          </button>
        </div>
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
                        <p className="text-xs text-muted-foreground">
                          {txn.statement?.sourceName ?? MANUAL_PAYMENT_LABELS[txn.paymentMethod ?? "other"] ?? "手動新增"}
                        </p>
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

                    <Select
                      value={txn.necessity ?? "unset"}
                      onValueChange={(v) => updateNecessity(txn.id, v)}
                    >
                      <SelectTrigger className="h-7 text-xs w-28 border-dashed">
                        <SelectValue>
                          {txn.necessity ? (
                            <span>{NECESSITY_LABELS[txn.necessity]}</span>
                          ) : (
                            <span className="text-muted-foreground">未分類</span>
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unset">— 未分類 —</SelectItem>
                        <SelectItem value="essential">必要消費</SelectItem>
                        <SelectItem value="discretionary">非必要消費</SelectItem>
                      </SelectContent>
                    </Select>

                    <AdvanceDialog
                      transactionId={txn.id}
                      amount={txn.amount}
                      isAdvance={txn.isAdvance}
                      selfAmount={txn.selfAmount}
                    />

                    <span className={`text-sm font-medium tabular-nums w-20 text-right ${txn.amount < 0 ? "text-emerald-600" : ""}`}>
                      {txn.amount < 0 ? "+" : ""}{formatCurrency(Math.abs(txn.amount))}
                    </span>

                    {!txn.statement && (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setConfirmingDelete(txn)}
                        aria-label="刪除"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={!!confirmingDelete}
        onOpenChange={(open) => { if (!open && !deleting) setConfirmingDelete(null); }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>刪除交易</DialogTitle>
            <DialogDescription>
              確定要刪除「<strong>{confirmingDelete?.description}</strong>」這筆手動新增的交易嗎？此操作無法復原。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={deleting} />}>取消</DialogClose>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> 刪除中...</>
              ) : (
                "確認刪除"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
