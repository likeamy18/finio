import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MappingsTable } from "@/components/settings/MappingsTable";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [mappings, categories] = await Promise.all([
    db.categoryMapping.findMany({
      orderBy: [{ sourceName: "asc" }, { externalCategory: "asc" }],
      include: { category: true },
    }),
    db.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }] }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Map external categories from CSV imports to your internal taxonomy.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">CSV Category Mappings</CardTitle>
        </CardHeader>
        <CardContent>
          <MappingsTable mappings={mappings} categories={categories} />
        </CardContent>
      </Card>
    </div>
  );
}
