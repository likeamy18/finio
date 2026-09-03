"use client";

import { useRouter, usePathname } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Search, X } from "lucide-react";
import type { Category } from "@/generated/prisma/client";
import { useCallback } from "react";

interface Props {
  categories: Category[];
  banks: string[];
  searchParams: {
    year?: string;
    month?: string;
    categoryId?: string;
    source?: string;
    bank?: string;
    search?: string;
    showDuplicates?: string;
  };
}

const YEARS = Array.from({ length: 5 }, (_, i) => String(new Date().getFullYear() - i));
const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}月` }));

export function TransactionFilters({ categories, banks, searchParams: sp }: Props) {
  const router = useRouter();
  const pathname = usePathname();

  const updateParams = useCallback(
    (updates: Record<string, string | null | undefined>) => {
      const params = new URLSearchParams();
      const merged = { ...sp, ...updates, page: "1" };
      for (const [k, v] of Object.entries(merged)) {
        if (v && v !== "all") params.set(k, v);
      }
      router.push(`${pathname}?${params.toString()}`);
    },
    [router, pathname, sp]
  );

  const hasFilters = sp.year || sp.month || sp.categoryId || sp.source || sp.bank || sp.search;

  return (
    <div className="flex flex-wrap gap-2 items-center">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Search transactions..."
          defaultValue={sp.search}
          className="pl-8 h-9 w-48 text-sm"
          onChange={(e) => {
            clearTimeout((window as Window & { searchTimeout?: ReturnType<typeof setTimeout> }).searchTimeout);
            (window as Window & { searchTimeout?: ReturnType<typeof setTimeout> }).searchTimeout = setTimeout(
              () => updateParams({ search: e.target.value || undefined }),
              400
            );
          }}
        />
      </div>

      <Select value={sp.year ?? "all"} onValueChange={(v) => updateParams({ year: v === "all" ? undefined : v })}>
        <SelectTrigger className="h-9 w-24 text-sm">
          <SelectValue placeholder="Year" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Years</SelectItem>
          {YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
        </SelectContent>
      </Select>

      <Select value={sp.month ?? "all"} onValueChange={(v) => updateParams({ month: v === "all" ? undefined : v })}>
        <SelectTrigger className="h-9 w-20 text-sm">
          <SelectValue placeholder="Month" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Months</SelectItem>
          {MONTHS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
        </SelectContent>
      </Select>

      <Select value={sp.categoryId ?? "all"} onValueChange={(v) => updateParams({ categoryId: v === "all" ? undefined : v })}>
        <SelectTrigger className="h-9 w-40 text-sm">
          <SelectValue placeholder="Category" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Categories</SelectItem>
          {categories.map((c) => (
            <SelectItem key={c.id} value={String(c.id)}>
              {c.icon} {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={sp.source ?? "all"} onValueChange={(v) => updateParams({ source: v === "all" ? undefined : v })}>
        <SelectTrigger className="h-9 w-36 text-sm">
          <SelectValue placeholder="Source" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Sources</SelectItem>
          <SelectItem value="credit_card">💳 Credit Card</SelectItem>
          <SelectItem value="bank_statement">🏦 Bank Statement</SelectItem>
          <SelectItem value="expense_app">📱 Expense App</SelectItem>
          <SelectItem value="manual">✍️ Manual</SelectItem>
        </SelectContent>
      </Select>

      {banks.length > 0 && (
        <Select value={sp.bank ?? "all"} onValueChange={(v) => updateParams({ bank: v === "all" ? undefined : v })}>
          <SelectTrigger className="h-9 w-40 text-sm">
            <SelectValue placeholder="Bank" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Banks</SelectItem>
            {banks.map((b) => (
              <SelectItem key={b} value={b}>{b}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <label className="flex items-center gap-1.5 cursor-pointer">
        <input
          type="checkbox"
          className="rounded border-border"
          checked={sp.showDuplicates === "1"}
          onChange={(e) => updateParams({ showDuplicates: e.target.checked ? "1" : undefined })}
        />
        <span className="text-sm text-muted-foreground">Show duplicates</span>
      </label>

      {hasFilters && (
        <button
          onClick={() => router.push(pathname)}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-3 w-3" /> Clear filters
        </button>
      )}
    </div>
  );
}
