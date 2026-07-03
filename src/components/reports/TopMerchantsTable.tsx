import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

interface Props {
  year: number;
  categoryId?: number;
}

export async function TopMerchantsTable({ year, categoryId }: Props) {
  const transactions = await db.transaction.findMany({
    where: {
      isDuplicate: false,
      amount: { gt: 0 },
      date: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) },
      ...(categoryId ? { categoryId } : {}),
    },
    select: { description: true, amount: true, category: { select: { name: true, color: true, icon: true } } },
  });

  const merchantMap = new Map<string, { total: number; count: number; category: { name: string; color: string; icon: string } | null }>();
  for (const t of transactions) {
    const existing = merchantMap.get(t.description);
    if (existing) { existing.total += t.amount; existing.count++; }
    else merchantMap.set(t.description, { total: t.amount, count: 1, category: t.category });
  }

  const top = [...merchantMap.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 15);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Top Merchants {year}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {top.length > 0 ? (
          <div className="divide-y">
            {top.map(([desc, d], i) => (
              <div key={desc} className="flex items-center justify-between px-4 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs text-muted-foreground w-5 text-right shrink-0">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate max-w-[160px]">{desc}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {d.category && (
                        <Badge variant="secondary" className="text-[10px] py-0">
                          {d.category.icon} {d.category.name}
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">{d.count}×</span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-medium tabular-nums">{formatCurrency(d.total)}</p>
                  <p className="text-xs text-muted-foreground">{formatCurrency(d.total / d.count)}/avg</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-8">No data</p>
        )}
      </CardContent>
    </Card>
  );
}
