import { db } from "@/lib/db";
import { UploadDropzone } from "@/components/statements/UploadDropzone";
import { StatementList } from "@/components/statements/StatementList";

export const dynamic = "force-dynamic";

export default async function StatementsPage() {
  const statements = await db.statement.findMany({
    orderBy: { uploadedAt: "desc" },
    include: {
      _count: { select: { transactions: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Statements</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Upload credit card PDFs or expense app CSV files.
        </p>
      </div>

      <UploadDropzone />

      {statements.length > 0 && <StatementList statements={statements} />}

      {statements.length === 0 && (
        <div className="text-center py-12 text-muted-foreground text-sm">
          No statements yet. Upload a PDF or CSV above to get started.
        </div>
      )}
    </div>
  );
}
