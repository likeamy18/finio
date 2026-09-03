"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Upload, FileText, Loader2, Lock, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function UploadDropzone() {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [pdfKind, setPdfKind] = useState<"credit_card" | "bank_statement">("credit_card");
  const inputRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function selectFile(file: File) {
    const allowed = file.name.endsWith(".pdf") || file.name.endsWith(".csv");
    if (!allowed) {
      toast.error("只支援 PDF 和 CSV 檔案");
      return;
    }
    setPendingFile(file);
    setPassword("");
    setPdfKind("credit_card");
    // Auto-focus password field if PDF
    if (file.name.endsWith(".pdf")) {
      setTimeout(() => passwordRef.current?.focus(), 50);
    }
  }

  function cancel() {
    setPendingFile(null);
    setPassword("");
  }

  async function submit() {
    if (!pendingFile || uploading) return;

    setUploading(true);
    const formData = new FormData();
    formData.append("file", pendingFile);
    if (pendingFile.name.endsWith(".csv")) {
      formData.append("sourceName", "CWMoney");
    }
    if (pendingFile.name.endsWith(".pdf")) {
      formData.append("pdfKind", pdfKind);
      if (password) formData.append("password", password);
    }

    try {
      const res = await fetch("/api/statements", { method: "POST", body: formData });
      const data = await res.json() as { transactionCount?: number; error?: string };
      if (!res.ok) {
        if (data.error === "password") {
          throw new Error("解析失敗，請確認密碼是否正確");
        }
        throw new Error(data.error ?? "上傳失敗");
      }
      toast.success(`成功匯入 ${data.transactionCount} 筆交易`);
      setPendingFile(null);
      setPassword("");
      router.refresh();
    } catch (err) {
      toast.error(String(err));
    } finally {
      setUploading(false);
    }
  }

  const isPdf = pendingFile?.name.endsWith(".pdf");

  // --- Pending file view ---
  if (pendingFile) {
    return (
      <Card className="border-2">
        <CardContent className="py-6 px-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-primary shrink-0" />
              <div>
                <p className="text-sm font-medium">{pendingFile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(pendingFile.size / 1024).toFixed(0)} KB ·{" "}
                  {isPdf ? (pdfKind === "bank_statement" ? "綜合對帳單" : "信用卡帳單") : "記帳 App CSV"}
                </p>
              </div>
            </div>
            <button onClick={cancel} className="text-muted-foreground hover:text-foreground transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>

          {isPdf && (
            <div className="flex gap-1.5 p-0.5 rounded-lg bg-muted text-xs">
              <button
                type="button"
                onClick={() => setPdfKind("credit_card")}
                className={cn(
                  "flex-1 h-8 rounded-md font-medium transition-colors",
                  pdfKind === "credit_card" ? "bg-background shadow-sm" : "text-muted-foreground"
                )}
              >
                💳 信用卡帳單
              </button>
              <button
                type="button"
                onClick={() => setPdfKind("bank_statement")}
                className={cn(
                  "flex-1 h-8 rounded-md font-medium transition-colors",
                  pdfKind === "bank_statement" ? "bg-background shadow-sm" : "text-muted-foreground"
                )}
              >
                🏦 綜合對帳單
              </button>
            </div>
          )}

          {isPdf && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="h-3 w-3" />
                <span>PDF 密碼（若無密碼保護請留空）</span>
              </div>
              <Input
                ref={passwordRef}
                type="password"
                placeholder="例：身分證後4碼 或 生日 MMDD"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
                className="h-9 text-sm"
                autoComplete="off"
              />
              <p className="text-[11px] text-muted-foreground">
                密碼僅用於當下解密，不會被儲存。
              </p>
            </div>
          )}

          <button
            onClick={submit}
            disabled={uploading}
            className="w-full flex items-center justify-center gap-2 h-9 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {uploading ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> 解析中...</>
            ) : (
              <><Upload className="h-4 w-4" /> 開始匯入</>
            )}
          </button>
        </CardContent>
      </Card>
    );
  }

  // --- Drop zone view ---
  return (
    <Card
      className={cn(
        "border-2 border-dashed transition-colors cursor-pointer",
        dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
      )}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) selectFile(file);
      }}
    >
      <CardContent className="flex flex-col items-center justify-center py-10 gap-3 text-center">
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.csv"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) selectFile(f); e.target.value = ""; }}
        />
        <div className="rounded-full bg-primary/10 p-3">
          {dragging ? <FileText className="h-6 w-6 text-primary" /> : <Upload className="h-6 w-6 text-primary" />}
        </div>
        <div>
          <p className="text-sm font-medium">拖曳檔案到這裡，或點擊選擇</p>
          <p className="text-xs text-muted-foreground mt-1">
            信用卡帳單 <strong>.PDF</strong> 或記帳 App <strong>.CSV</strong>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
