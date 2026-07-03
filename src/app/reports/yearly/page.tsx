import { YoYComparison } from "@/components/reports/YoYComparison";
import { YearPicker } from "@/components/reports/YearPicker";
import { getYearlyReport } from "@/lib/reports";

export const dynamic = "force-dynamic";

interface SearchParams { year?: string; compareYear?: string }

export default async function YearlyReportPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const year = parseInt(sp.year ?? String(new Date().getFullYear()));
  const compareYear = parseInt(sp.compareYear ?? String(year - 1));

  const data = await getYearlyReport(year, compareYear);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Year-over-Year</h1>
          <p className="text-muted-foreground text-sm mt-1">Compare spending across two years</p>
        </div>
        <div className="flex items-center gap-2">
          <YearPicker value={year} paramName="year" />
          <span className="text-sm text-muted-foreground">vs</span>
          <YearPicker value={compareYear} paramName="compareYear" />
        </div>
      </div>
      <YoYComparison data={data} year={year} compareYear={compareYear} />
    </div>
  );
}
