"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Category, CategoryMapping } from "@/generated/prisma/client";

type MappingWithCategory = CategoryMapping & { category: Category | null };

interface Props {
  mappings: MappingWithCategory[];
  categories: Category[];
}

export function MappingsTable({ mappings, categories }: Props) {
  const router = useRouter();
  const [saving, setSaving] = useState<number | null>(null);

  async function updateMapping(id: number, categoryId: string | null) {
    setSaving(id);
    const catId = !categoryId || categoryId === "none" ? null : parseInt(categoryId);
    const res = await fetch("/api/settings/mappings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, categoryId: catId }),
    });
    if (res.ok) { toast.success("Mapping saved"); router.refresh(); }
    else toast.error("Failed to save mapping");
    setSaving(null);
  }

  if (mappings.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4 text-center">
        No category mappings yet. They appear here after you import a CSV file.
      </p>
    );
  }

  // Group by source
  const grouped = new Map<string, MappingWithCategory[]>();
  for (const m of mappings) {
    if (!grouped.has(m.sourceName)) grouped.set(m.sourceName, []);
    grouped.get(m.sourceName)!.push(m);
  }

  return (
    <div className="space-y-6">
      {[...grouped.entries()].map(([source, items]) => (
        <div key={source}>
          <h3 className="text-sm font-medium mb-3">{source}</h3>
          <div className="border rounded-lg divide-y">
            {items.map((m) => (
              <div key={m.id} className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm">{m.externalCategory}</span>
                <Select
                  value={m.categoryId ? String(m.categoryId) : "none"}
                  onValueChange={(v) => updateMapping(m.id, v)}
                  disabled={saving === m.id}
                >
                  <SelectTrigger className="h-8 w-44 text-xs">
                    <SelectValue>
                      {m.category ? `${m.category.icon} ${m.category.name}` : "— Not mapped —"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Not mapped —</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.icon} {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
