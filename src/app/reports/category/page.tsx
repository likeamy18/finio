import { CategoryDonut } from "@/components/reports/CategoryDonut";
import { TrendLineChart } from "@/components/reports/TrendLineChart";
import { getCategoryReport, getTrendReport } from "@/lib/reports";

export const dynamic = "force-dynamic";

interface SearchParams { year?: string; month?: string; days?: string }

export default async function CategoryReportPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const year = parseInt(sp.year ?? String(new Date().getFullYear()));
  const month = sp.month ? parseInt(sp.month) : undefined;
  const days = parseInt(sp.days ?? "90");

  const [categoryData, trendData] = await Promise.all([
    getCategoryReport(year, month),
    getTrendReport(days),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Category Analysis</h1>
        <p className="text-muted-foreground text-sm mt-1">Spending by category and spending trends</p>
      </div>
      <div className="grid md:grid-cols-2 gap-6">
        <CategoryDonut data={categoryData} title="Category Breakdown" />
        <TrendLineChart data={trendData} days={days} />
      </div>
    </div>
  );
}
