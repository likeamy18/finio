import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface Props {
  data: { essential: number; discretionary: number; unclassified: number; total: number };
}

const SEGMENTS = [
  { key: "essential" as const, label: "必要消費", color: "#0ea5e9" },
  { key: "discretionary" as const, label: "非必要消費", color: "#f97316" },
  { key: "unclassified" as const, label: "未分類", color: "#9ca3af" },
];

export function NecessityBreakdown({ data }: Props) {
  const hasData = data.total > 0;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Essential vs. Discretionary Spending</CardTitle>
        <p className="text-sm text-muted-foreground">Total: {formatCurrency(data.total)}</p>
      </CardHeader>
      <CardContent>
        {hasData ? (
          <div className="space-y-3">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
              {SEGMENTS.map((s) => {
                const amount = data[s.key];
                const pct = (amount / data.total) * 100;
                return pct > 0 ? (
                  <div key={s.key} style={{ width: `${pct}%`, backgroundColor: s.color }} />
                ) : null;
              })}
            </div>
            <div className="space-y-1.5">
              {SEGMENTS.map((s) => {
                const amount = data[s.key];
                const pct = data.total > 0 ? (amount / data.total) * 100 : 0;
                return (
                  <div key={s.key} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                      <span>{s.label}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{pct.toFixed(1)}%</span>
                      <span className="font-medium text-foreground">{formatCurrency(amount)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="h-24 flex items-center justify-center text-muted-foreground text-sm">No data</div>
        )}
      </CardContent>
    </Card>
  );
}
