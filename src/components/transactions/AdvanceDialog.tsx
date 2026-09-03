"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HandCoins, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/utils";

interface Props {
  transactionId: number;
  amount: number;
  isAdvance: boolean;
  selfAmount: number | null;
}

export function AdvanceDialog({ transactionId, amount, isAdvance, selfAmount }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(isAdvance);
  const [selfAmountInput, setSelfAmountInput] = useState(selfAmount != null ? String(selfAmount) : "");

  const parsedSelf = selfAmountInput === "" ? null : parseFloat(selfAmountInput);
  const advanceAmount = enabled && parsedSelf != null && !Number.isNaN(parsedSelf) ? amount - parsedSelf : null;

  function resetToSaved() {
    setEnabled(isAdvance);
    setSelfAmountInput(selfAmount != null ? String(selfAmount) : "");
  }

  async function handleSave() {
    if (enabled && (parsedSelf === null || Number.isNaN(parsedSelf))) {
      toast.error("請填寫自己負擔金額");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/transactions/${transactionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAdvance: enabled, selfAmount: enabled ? parsedSelf : null }),
      });
      if (!res.ok) throw new Error("failed");
      toast.success("已更新代墊資訊");
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("更新失敗，請再試一次");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetToSaved(); }}>
      <DialogTrigger
        render={
          isAdvance ? (
            <Button variant="secondary" size="xs" className="text-[10px]">🤝 代墊</Button>
          ) : (
            <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label="標記代墊" />
          )
        }
      >
        {!isAdvance && <HandCoins className="h-3.5 w-3.5" />}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>代墊款項</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              className="rounded border-border"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            此筆為代墊款項（先幫別人付款）
          </label>

          {enabled && (
            <div className="space-y-1">
              <Label htmlFor="self-amount">自己負擔金額</Label>
              <Input
                id="self-amount"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={selfAmountInput}
                onChange={(e) => setSelfAmountInput(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                交易總額 {formatCurrency(amount)}
                {advanceAmount !== null && (
                  <> ・ 代墊給他人 {formatCurrency(advanceAmount)}</>
                )}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={saving} />}>取消</DialogClose>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> 儲存中...</> : "儲存"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
