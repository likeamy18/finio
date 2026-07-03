import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatCurrency } from "@/lib/utils";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function StatementDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const statement = await db.statement.findUnique({
    where: { id: parseInt(id) },
    include: {
      transactions: {
        orderBy: { date: "desc" },
        include: { category: true },
      },
    },
  });

  if (!statement) notFound();

  const total = statement.transactions
    .filter((t) => !t.isDuplicate && t.amount > 0)
    .reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/statements" className="text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{statement.filename}</h1>
          <p className="text-muted-foreground text-sm">
            {statement.sourceName} · {statement.transactions.length} transactions · {formatCurrency(total)}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Transactions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {statement.transactions.map((txn) => (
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
                  {txn.isDuplicate && (
                    <Badge variant="outline" className="text-xs text-orange-500 border-orange-300">
                      Duplicate
                    </Badge>
                  )}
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
    </div>
  );
}
