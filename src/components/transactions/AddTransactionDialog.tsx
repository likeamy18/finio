"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Loader2 } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Category } from "@/generated/prisma/client";

interface Props {
  categories: Category[];
}

const PAYMENT_METHODS = [
  { value: "credit_card", label: "💳 信用卡" },
  { value: "cash", label: "💵 現金" },
  { value: "bank_transfer", label: "🏦 匯款" },
  { value: "other", label: "📦 其他" },
];

const today = () => new Date().toISOString().slice(0, 10);

export function AddTransactionDialog({ categories }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [date, setDate] = useState(today());
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("none");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [necessity, setNecessity] = useState("unset");

  function reset() {
    setDate(today());
    setDescription("");
    setAmount("");
    setCategoryId("none");
    setPaymentMethod("cash");
    setNecessity("unset");
  }

  async function handleSubmit() {
    const parsedAmount = parseFloat(amount);
    if (!description.trim() || Number.isNaN(parsedAmount)) {
      toast.error("請填寫描述和金額");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          description: description.trim(),
          amount: parsedAmount,
          categoryId: categoryId === "none" ? null : parseInt(categoryId),
          paymentMethod,
          necessity: necessity === "unset" ? null : necessity,
        }),
      });
      if (!res.ok) throw new Error("failed");
      toast.success("已新增交易");
      setOpen(false);
      reset();
      router.refresh();
    } catch {
      toast.error("新增失敗，請再試一次");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm" className="text-xs">
            <Plus className="h-3.5 w-3.5" /> Add Transaction
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>手動新增交易</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="txn-date">日期</Label>
            <Input id="txn-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>

          <div className="space-y-1">
            <Label htmlFor="txn-desc">描述</Label>
            <Input
              id="txn-desc"
              placeholder="例如：便利商店"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="txn-amount">金額</Label>
            <Input
              id="txn-amount"
              type="number"
              step="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label>類別</Label>
            <Select value={categoryId} onValueChange={(v) => setCategoryId(v ?? "none")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— None —</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>{c.icon} {c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>付款方式</Label>
            <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v ?? "cash")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>消費性質</Label>
            <Select value={necessity} onValueChange={(v) => setNecessity(v ?? "unset")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">— 未分類 —</SelectItem>
                <SelectItem value="essential">必要消費</SelectItem>
                <SelectItem value="discretionary">非必要消費</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={saving} />}>取消</DialogClose>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> 儲存中...</> : "新增"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
