"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import type { Category, CategoryRule } from "@/generated/prisma/client";

type CategoryWithChildren = Category & {
  children: (Category & { rules: CategoryRule[]; _count: { transactions: number } })[];
  rules: CategoryRule[];
  _count: { transactions: number };
};

interface Props {
  categories: CategoryWithChildren[];
}

export function CategoryTree({ categories }: Props) {
  const router = useRouter();
  const [expanded, setExpanded] = useState<Set<number>>(new Set(categories.map((c) => c.id)));
  const [newKeyword, setNewKeyword] = useState<{ catId: number; value: string } | null>(null);

  async function addRule(categoryId: number, keyword: string) {
    if (!keyword.trim()) return;
    const res = await fetch(`/api/categories/${categoryId}/rules`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keyword: keyword.trim(), matchType: "contains", priority: 5 }),
    });
    if (res.ok) {
      toast.success(`Rule added: "${keyword}"`);
      setNewKeyword(null);
      router.refresh();
    } else {
      toast.error("Failed to add rule");
    }
  }

  async function deleteRule(categoryId: number, ruleId: number) {
    const res = await fetch(`/api/categories/${categoryId}/rules?ruleId=${ruleId}`, { method: "DELETE" });
    if (res.ok) { toast.success("Rule deleted"); router.refresh(); }
  }

  function toggle(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-3">
      {categories.map((cat) => (
        <Card key={cat.id}>
          <CardContent className="p-0">
            <button
              onClick={() => toggle(cat.id)}
              className="flex w-full items-center justify-between px-4 py-3 hover:bg-accent transition-colors rounded-t-lg"
            >
              <div className="flex items-center gap-2">
                {expanded.has(cat.id) ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                <span className="text-base">{cat.icon}</span>
                <span className="font-medium">{cat.name}</span>
                <div className="h-3 w-3 rounded-full border" style={{ backgroundColor: cat.color }} />
              </div>
              <Badge variant="secondary">{cat._count.transactions} txns</Badge>
            </button>

            {expanded.has(cat.id) && (
              <div className="border-t divide-y">
                {/* Keyword rules for parent */}
                {cat.rules.length > 0 && (
                  <div className="px-4 py-2 bg-muted/30">
                    <p className="text-xs text-muted-foreground mb-1">Rules</p>
                    <div className="flex flex-wrap gap-1">
                      {cat.rules.map((r) => (
                        <Badge key={r.id} variant="outline" className="text-xs gap-1 pr-1">
                          {r.keyword}
                          <button onClick={() => deleteRule(cat.id, r.id)} className="hover:text-destructive">
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sub-categories */}
                {cat.children.map((child) => (
                  <div key={child.id} className="px-6 py-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{child.icon}</span>
                        <span className="text-sm font-medium">{child.name}</span>
                        <div className="h-2.5 w-2.5 rounded-full border" style={{ backgroundColor: child.color }} />
                      </div>
                      <Badge variant="secondary" className="text-xs">{child._count.transactions} txns</Badge>
                    </div>

                    {child.rules.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {child.rules.map((r) => (
                          <Badge key={r.id} variant="outline" className="text-xs gap-1 pr-1">
                            {r.keyword}
                            <button onClick={() => deleteRule(child.id, r.id)} className="hover:text-destructive">
                              <Trash2 className="h-2.5 w-2.5" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}

                    {newKeyword?.catId === child.id ? (
                      <div className="mt-2 flex gap-1">
                        <input
                          autoFocus
                          type="text"
                          value={newKeyword.value}
                          onChange={(e) => setNewKeyword({ catId: child.id, value: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") addRule(child.id, newKeyword.value);
                            if (e.key === "Escape") setNewKeyword(null);
                          }}
                          className="h-7 px-2 text-xs border rounded flex-1"
                          placeholder="Keyword (press Enter)"
                        />
                        <button onClick={() => addRule(child.id, newKeyword.value)} className="text-xs px-2 py-1 bg-primary text-primary-foreground rounded">Add</button>
                        <button onClick={() => setNewKeyword(null)} className="text-xs px-2 py-1 border rounded">Cancel</button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setNewKeyword({ catId: child.id, value: "" })}
                        className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <Plus className="h-3 w-3" /> Add keyword rule
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
