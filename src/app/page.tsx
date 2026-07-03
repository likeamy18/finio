import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { TrendingUp, Receipt, FileText, Tag, ArrowRight } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [totalTxns, uncategorized, statements, recentTxns] = await Promise.all([
    db.transaction.count({ where: { isDuplicate: false } }),
    db.transaction.count({ where: { isDuplicate: false, categoryId: null } }),
    db.statement.count(),
    db.transaction.findMany({
      where: { isDuplicate: false },
      orderBy: { date: "desc" },
      take: 10,
      include: { category: true },
    }),
  ]);

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const monthlyTotal = await db.transaction.aggregate({
    where: {
      isDuplicate: false,
      amount: { gt: 0 },
      date: { gte: startOfMonth },
    },
    _sum: { amount: true },
  });

  const monthTotal = monthlyTotal._sum.amount ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Welcome to Finio — your personal financial insights hub.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <TrendingUp className="h-3.5 w-3.5" /> This Month
            </div>
            <div className="text-2xl font-bold">{formatCurrency(monthTotal)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Receipt className="h-3.5 w-3.5" /> Transactions
            </div>
            <div className="text-2xl font-bold">{totalTxns.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <FileText className="h-3.5 w-3.5" /> Statements
            </div>
            <div className="text-2xl font-bold">{statements}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Tag className="h-3.5 w-3.5" /> Uncategorized
            </div>
            <div className="text-2xl font-bold text-amber-500">{uncategorized}</div>
          </CardContent>
        </Card>
      </div>

      {/* Quick actions when empty */}
      {totalTxns === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center gap-4">
            <div className="rounded-full bg-primary/10 p-4">
              <FileText className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">Get started with Finio</h3>
              <p className="text-muted-foreground text-sm mt-1 max-w-sm">
                Upload a credit card statement PDF or import a CSV from your expense tracking app to begin.
              </p>
            </div>
            <Link
              href="/statements"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Upload Statement <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Recent transactions */}
      {recentTxns.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Transactions</CardTitle>
            <Link href="/transactions" className="text-xs text-primary hover:underline flex items-center gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {recentTxns.map((txn) => (
                <div key={txn.id} className="flex items-center justify-between px-6 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: txn.category?.color ?? "#9ca3af" }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{txn.description}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(txn.date)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-4">
                    {txn.category ? (
                      <Badge variant="secondary" className="text-xs hidden sm:flex">
                        {txn.category.icon} {txn.category.name}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs text-amber-500 border-amber-300 hidden sm:flex">
                        Uncategorized
                      </Badge>
                    )}
                    <span className={`text-sm font-medium tabular-nums ${txn.amount < 0 ? "text-emerald-600" : ""}`}>
                      {txn.amount < 0 ? "+" : ""}{formatCurrency(Math.abs(txn.amount))}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
