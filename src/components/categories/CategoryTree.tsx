"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { ChevronDown, ChevronRight, Plus, Trash2, Pencil, Loader2 } from "lucide-react";
import type { Category, CategoryRule } from "@/generated/prisma/client";

type CategoryWithChildren = Category & {
  children: (Category & { rules: CategoryRule[]; _count: { transactions: number } })[];
  rules: CategoryRule[];
  _count: { transactions: number };
};

interface Props {
  categories: CategoryWithChildren[];
}

type EditTarget = { id: number; name: string; icon: string; color: string };
type DeleteTarget = { id: number; name: string; txnCount: number };

export function CategoryTree({ categories }: Props) {
  const router = useRouter();
  const [expanded, setExpanded] = useState<Set<number>>(new Set(categories.map((c) => c.id)));
  const [newKeyword, setNewKeyword] = useState<{ catId: number; value: string } | null>(null);
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [addingChildTo, setAddingChildTo] = useState<number | null>(null);
  const [addingTopLevel, setAddingTopLevel] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("📦");

  function toggle(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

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

  async function saveEdit() {
    if (!editing || !editing.name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/categories/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editing.name.trim(), icon: editing.icon, color: editing.color }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null) as { error?: string } | null;
        throw new Error(data?.error ?? "failed");
      }
      toast.success("已更新分類");
      setEditing(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message !== "failed" ? err.message : "更新失敗，請再試一次");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmingDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/categories/${confirmingDelete.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null) as { error?: string } | null;
        throw new Error(data?.error ?? "failed");
      }
      toast.success(`已刪除「${confirmingDelete.name}」`);
      setConfirmingDelete(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message !== "failed" ? err.message : "刪除失敗，請再試一次");
    } finally {
      setDeleting(false);
    }
  }

  async function createCategory(parentId: number | null) {
    if (!newCatName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCatName.trim(),
          icon: newCatIcon || "📦",
          color: "#6366f1",
          ...(parentId ? { parentId } : {}),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null) as { error?: string } | null;
        throw new Error(data?.error ?? "failed");
      }
      toast.success("已新增分類");
      setAddingChildTo(null);
      setAddingTopLevel(false);
      setNewCatName("");
      setNewCatIcon("📦");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message !== "failed" ? err.message : "新增失敗，請再試一次");
    } finally {
      setSaving(false);
    }
  }

  function renderRules(cat: { id: number; rules: CategoryRule[] }) {
    return (
      <div className="mt-1.5">
        {cat.rules.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-1.5">
            {cat.rules.map((r) => (
              <Badge key={r.id} variant="outline" className="text-xs gap-1 pr-1">
                {r.keyword}
                <button onClick={() => deleteRule(cat.id, r.id)} className="hover:text-destructive">
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              </Badge>
            ))}
          </div>
        )}
        {newKeyword?.catId === cat.id ? (
          <div className="flex gap-1">
            <input
              autoFocus
              type="text"
              value={newKeyword.value}
              onChange={(e) => setNewKeyword({ catId: cat.id, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") addRule(cat.id, newKeyword.value);
                if (e.key === "Escape") setNewKeyword(null);
              }}
              className="h-7 px-2 text-xs border rounded flex-1"
              placeholder="Keyword (press Enter)"
            />
            <button onClick={() => addRule(cat.id, newKeyword.value)} className="text-xs px-2 py-1 bg-primary text-primary-foreground rounded">Add</button>
            <button onClick={() => setNewKeyword(null)} className="text-xs px-2 py-1 border rounded">Cancel</button>
          </div>
        ) : (
          <button
            onClick={() => setNewKeyword({ catId: cat.id, value: "" })}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Plus className="h-3 w-3" /> Add keyword rule
          </button>
        )}
      </div>
    );
  }

  function renderEditForm() {
    if (!editing) return null;
    return (
      <div className="flex items-center gap-2">
        <Input
          value={editing.icon}
          onChange={(e) => setEditing({ ...editing, icon: e.target.value })}
          className="h-8 w-12 text-center"
          maxLength={4}
        />
        <Input
          autoFocus
          value={editing.name}
          onChange={(e) => setEditing({ ...editing, name: e.target.value })}
          onKeyDown={(e) => { if (e.key === "Enter") saveEdit(); if (e.key === "Escape") setEditing(null); }}
          className="h-8 flex-1"
        />
        <input
          type="color"
          value={editing.color}
          onChange={(e) => setEditing({ ...editing, color: e.target.value })}
          className="h-8 w-8 rounded border cursor-pointer"
        />
        <Button size="sm" onClick={saveEdit} disabled={saving}>
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {categories.map((cat) => (
        <Card key={cat.id}>
          <CardContent className="p-0">
            {editing?.id === cat.id ? (
              <div className="px-4 py-3">{renderEditForm()}</div>
            ) : (
              <div className="flex w-full items-center justify-between px-4 py-3 hover:bg-accent transition-colors rounded-t-lg">
                <button onClick={() => toggle(cat.id)} className="flex items-center gap-2 flex-1 min-w-0">
                  {expanded.has(cat.id) ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                  <span className="text-base">{cat.icon}</span>
                  <span className="font-medium">{cat.name}</span>
                  <div className="h-3 w-3 rounded-full border shrink-0" style={{ backgroundColor: cat.color }} />
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <Badge variant="secondary">{cat._count.transactions} txns</Badge>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setEditing({ id: cat.id, name: cat.name, icon: cat.icon, color: cat.color })}
                    aria-label="編輯"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={() => setConfirmingDelete({ id: cat.id, name: cat.name, txnCount: cat._count.transactions })}
                    aria-label="刪除"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}

            {expanded.has(cat.id) && (
              <div className="border-t divide-y">
                {/* Keyword rules for the parent category itself */}
                <div className="px-4 py-2 bg-muted/30">
                  <p className="text-xs text-muted-foreground mb-1">Rules for {cat.name}</p>
                  {renderRules(cat)}
                </div>

                {/* Sub-categories */}
                {cat.children.map((child) => (
                  <div key={child.id} className="px-6 py-3">
                    {editing?.id === child.id ? (
                      renderEditForm()
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm">{child.icon}</span>
                          <span className="text-sm font-medium">{child.name}</span>
                          <div className="h-2.5 w-2.5 rounded-full border shrink-0" style={{ backgroundColor: child.color }} />
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Badge variant="secondary" className="text-xs">{child._count.transactions} txns</Badge>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setEditing({ id: child.id, name: child.name, icon: child.icon, color: child.color })}
                            aria-label="編輯"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            onClick={() => setConfirmingDelete({ id: child.id, name: child.name, txnCount: child._count.transactions })}
                            aria-label="刪除"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    )}
                    {editing?.id !== child.id && renderRules(child)}
                  </div>
                ))}

                {/* Add subcategory */}
                <div className="px-6 py-3">
                  {addingChildTo === cat.id ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={newCatIcon}
                        onChange={(e) => setNewCatIcon(e.target.value)}
                        className="h-8 w-12 text-center"
                        maxLength={4}
                      />
                      <Input
                        autoFocus
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") createCategory(cat.id);
                          if (e.key === "Escape") setAddingChildTo(null);
                        }}
                        placeholder="Subcategory name"
                        className="h-8 flex-1"
                      />
                      <Button size="sm" onClick={() => createCategory(cat.id)} disabled={saving}>
                        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Add"}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => { setAddingChildTo(null); setNewCatName(""); }} disabled={saving}>Cancel</Button>
                    </div>
                  ) : (
                    <button
                      onClick={() => { setAddingChildTo(cat.id); setNewCatName(""); setNewCatIcon("📦"); }}
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Plus className="h-3 w-3" /> Add subcategory
                    </button>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}

      {/* Add top-level category */}
      <Card>
        <CardContent className="p-4">
          {addingTopLevel ? (
            <div className="flex items-center gap-2">
              <Input
                value={newCatIcon}
                onChange={(e) => setNewCatIcon(e.target.value)}
                className="h-8 w-12 text-center"
                maxLength={4}
              />
              <Input
                autoFocus
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") createCategory(null);
                  if (e.key === "Escape") setAddingTopLevel(false);
                }}
                placeholder="Category name"
                className="h-8 flex-1"
              />
              <Button size="sm" onClick={() => createCategory(null)} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Add"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => { setAddingTopLevel(false); setNewCatName(""); }} disabled={saving}>Cancel</Button>
            </div>
          ) : (
            <button
              onClick={() => { setAddingTopLevel(true); setNewCatName(""); setNewCatIcon("📦"); }}
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <Plus className="h-4 w-4" /> New Category
            </button>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!confirmingDelete}
        onOpenChange={(open) => { if (!open && !deleting) setConfirmingDelete(null); }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>刪除分類</DialogTitle>
            <DialogDescription>
              確定要刪除「<strong>{confirmingDelete?.name}</strong>」嗎？
              {confirmingDelete && confirmingDelete.txnCount > 0 && (
                <> 該分類下的 <strong>{confirmingDelete.txnCount} 筆交易</strong>會被移到 Uncategorized。</>
              )}
              {" "}此操作無法復原。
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
    </div>
  );
}
