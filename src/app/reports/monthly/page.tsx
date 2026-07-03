import { MonthlyBarChart } from "@/components/reports/MonthlyBarChart";
import { CategoryDonut } from "@/components/reports/CategoryDonut";
import { TopMerchantsTable } from "@/components/reports/TopMerchantsTable";
import { YearPicker } from "@/components/reports/YearPicker";
import { getMonthlyReport, getCategoryReport } from "@/lib/reports";

export const dynamic = "force-dynamic";

interface SearchParams { year?: string }

export default async function MonthlyReportPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const year = parseInt(sp.year ?? String(new Date().getFullYear()));

  const [monthlyData, categoryData] = await Promise.all([
    getMonthlyReport(year),
    getCategoryReport(year),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Monthly Report</h1>
          <p className="text-muted-foreground text-sm mt-1">Spending breakdown by month and category</p>
        </div>
        <YearPicker value={year} />
      </div>

      <MonthlyBarChart data={monthlyData} year={year} />

      <div className="grid md:grid-cols-2 gap-6">
        <CategoryDonut data={categoryData} title={`${year} Category Breakdown`} />
        <TopMerchantsTable year={year} />
      </div>
    </div>
  );
}
