import { db } from "@/lib/db";
import { TransactionTable } from "@/components/transactions/TransactionTable";
import { TransactionFilters } from "@/components/transactions/TransactionFilters";

export const dynamic = "force-dynamic";

interface SearchParams {
  year?: string;
  month?: string;
  categoryId?: string;
  source?: string;
  bank?: string;
  search?: string;
  showDuplicates?: string;
  page?: string;
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const page = parseInt(sp.page ?? "1");
  const pageSize = 50;

  const statementFilter: Record<string, string> = {};
  if (sp.source && sp.source !== "manual") statementFilter.sourceType = sp.source;
  if (sp.bank) statementFilter.sourceName = sp.bank;

  const where = {
    isDuplicate: sp.showDuplicates === "1" ? undefined : false,
    ...(sp.year || sp.month
      ? {
          date: {
            gte: new Date(`${sp.year ?? new Date().getFullYear()}-${sp.month?.padStart(2, "0") ?? "01"}-01`),
            lt: sp.month
              ? new Date(`${sp.year ?? new Date().getFullYear()}-${String(parseInt(sp.month) + 1).padStart(2, "0")}-01`)
              : new Date(`${parseInt(sp.year ?? String(new Date().getFullYear())) + 1}-01-01`),
          },
        }
      : {}),
    ...(sp.categoryId ? { categoryId: parseInt(sp.categoryId) } : {}),
    ...(sp.source === "manual"
      ? { statementId: null }
      : Object.keys(statementFilter).length > 0
      ? { statement: statementFilter }
      : {}),
    ...(sp.search ? { description: { contains: sp.search } } : {}),
  };

  const [transactions, total, categories, banks] = await Promise.all([
    db.transaction.findMany({
      where,
      orderBy: { date: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { category: true, statement: { select: { sourceName: true, sourceType: true } } },
    }),
    db.transaction.count({ where }),
    db.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }] }),
    db.statement.findMany({
      where: { sourceType: { in: ["credit_card", "bank_statement"] } },
      select: { sourceName: true },
      distinct: ["sourceName"],
      orderBy: { sourceName: "asc" },
    }),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>
        <p className="text-muted-foreground text-sm mt-1">{total.toLocaleString()} transactions found</p>
      </div>
      <TransactionFilters categories={categories} banks={banks.map((b) => b.sourceName)} searchParams={sp} />
      <TransactionTable transactions={transactions} categories={categories} total={total} page={page} pageSize={pageSize} />
    </div>
  );
}
