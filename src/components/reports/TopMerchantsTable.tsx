import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { effectiveAmount } from "@/lib/reports";

interface Props {
  year: number;
  month?: number;
  categoryId?: number;
}

export async function TopMerchantsTable({ year, month, categoryId }: Props) {
  const dateFilter = month != null
    ? { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) }
    : { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) };

  const allTransactions = await db.transaction.findMany({
    where: {
      isDuplicate: false,
      amount: { gt: 0 },
      date: dateFilter,
      ...(categoryId ? { categoryId } : {}),
    },
    select: {
      description: true,
      amount: true,
      isAdvance: true,
      selfAmount: true,
      date: true,
      category: { select: { name: true, color: true, icon: true } },
    },
  });

  // Sorted by effective (self-burden) amount rather than the DB column, since
  // advance-payment transactions can rank differently once reimbursed.
  const transactions = allTransactions
    .map((t) => ({ ...t, effective: effectiveAmount(t) }))
    .sort((a, b) => b.effective - a.effective)
    .slice(0, 15);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Largest Transactions {year}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {transactions.length > 0 ? (
          <div className="divide-y">
            {transactions.map((t, i) => (
              <div key={i} className="flex items-center justify-between px-4 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs text-muted-foreground w-5 text-right shrink-0">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate max-w-[160px]">{t.description}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {t.category && (
                        <Badge variant="secondary" className="text-[10px] py-0">
                          {t.category.icon} {t.category.name}
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {t.date.toLocaleDateString("en-CA")}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-medium tabular-nums">{formatCurrency(t.effective)}</p>
                  {t.isAdvance && t.effective !== t.amount && (
                    <p className="text-xs text-muted-foreground">of {formatCurrency(t.amount)} 代墊</p>
                  )}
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
