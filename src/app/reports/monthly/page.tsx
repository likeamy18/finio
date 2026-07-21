import { MonthlyBarChart } from "@/components/reports/MonthlyBarChart";
import { CategoryDonut } from "@/components/reports/CategoryDonut";
import { TopMerchantsTable } from "@/components/reports/TopMerchantsTable";
import { NecessityBreakdown } from "@/components/reports/NecessityBreakdown";
import { YearPicker } from "@/components/reports/YearPicker";
import { MonthPicker } from "@/components/reports/MonthPicker";
import { getMonthlyReport, getCategoryReport, getNecessityReport } from "@/lib/reports";

export const dynamic = "force-dynamic";

interface SearchParams { year?: string; month?: string }

export default async function MonthlyReportPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const year = parseInt(sp.year ?? String(new Date().getFullYear()));
  const month = sp.month ? parseInt(sp.month) : undefined;

  const [monthlyData, categoryData, necessityData] = await Promise.all([
    getMonthlyReport(year),
    getCategoryReport(year, month),
    getNecessityReport(year, month),
  ]);

  const periodLabel = month ? `${year}-${String(month).padStart(2, "0")}` : String(year);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Monthly Report</h1>
          <p className="text-muted-foreground text-sm mt-1">Spending breakdown by month and category</p>
        </div>
        <div className="flex items-center gap-2">
          <YearPicker value={year} />
          <MonthPicker value={month} year={year} />
        </div>
      </div>

      <MonthlyBarChart data={monthlyData} year={year} />

      <div className="grid md:grid-cols-2 gap-6">
        <CategoryDonut data={categoryData} title={`${periodLabel} Category Breakdown`} />
        <TopMerchantsTable year={year} month={month} />
        <div className="md:col-span-2">
          <NecessityBreakdown data={necessityData} />
        </div>
      </div>
    </div>
  );
}
