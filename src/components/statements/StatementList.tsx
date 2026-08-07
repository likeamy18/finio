"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import Link from "next/link";
import { FileText, Trash2, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { formatDate } from "@/lib/utils";

type StatementRow = {
  id: number;
  sourceName: string;
  filename: string;
  uploadedAt: Date;
  parseStatus: string;
  sourceType: string;
  _count: { transactions: number };
};

export function StatementList({ statements }: { statements: StatementRow[] }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState<StatementRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!confirming) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/statements/${confirming.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast.success(`已刪除「${confirming.filename}」`);
      setConfirming(null);
      router.refresh();
    } catch {
      toast.error("刪除失敗，請再試一次");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Uploaded Statements</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {statements.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between px-6 py-4 hover:bg-accent/50 transition-colors"
              >
                <Link
                  href={`/statements/${s.id}`}
                  className="flex items-center gap-3 min-w-0 flex-1"
                >
                  <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{s.filename}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.sourceName} · {formatDate(s.uploadedAt)} · {s._count.transactions} 筆
                    </p>
                  </div>
                </Link>

                <div className="flex items-center gap-2 shrink-0 ml-4">
                  <Badge
                    variant={
                      s.parseStatus === "parsed"
                        ? "default"
                        : s.parseStatus === "error"
                        ? "destructive"
                        : "secondary"
                    }
                    className="text-xs"
                  >
                    {s.parseStatus}
                  </Badge>
                  <Badge variant="outline" className="text-xs hidden sm:flex">
                    {s.sourceType === "credit_card"
                      ? "💳 信用卡"
                      : s.sourceType === "bank_statement"
                      ? "🏦 綜合對帳單"
                      : "📱 記帳 App"}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={() => setConfirming(s)}
                    aria-label="刪除"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={!!confirming}
        onOpenChange={(open) => { if (!open && !deleting) setConfirming(null); }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>刪除帳單</DialogTitle>
            <DialogDescription>
              確定要刪除 <strong>{confirming?.filename}</strong> 嗎？
              相關的 <strong>{confirming?._count.transactions} 筆交易</strong>也會一併刪除，此操作無法復原。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={deleting} />}>
              取消
            </DialogClose>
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
    </>
  );
}
