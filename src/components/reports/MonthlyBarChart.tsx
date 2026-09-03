"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface MonthData {
  month: string;
  total: number;
  sources: { name: string; color: string; amount: number }[];
}

interface Props {
  data: MonthData[];
  year: number;
}

const MONTH_LABELS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export function MonthlyBarChart({ data, year }: Props) {
  // Collect all payment sources (cash, or credit card by bank) that appear in any month
  const sourceSet = new Map<string, string>();
  for (const m of data) {
    for (const s of m.sources) sourceSet.set(s.name, s.color);
  }

  const chartData = data.map((m, i) => {
    const row: Record<string, string | number> = { month: MONTH_LABELS[i] ?? m.month };
    for (const s of m.sources) row[s.name] = Math.round(s.amount);
    return row;
  });

  const totalSpend = data.reduce((s, m) => s + m.total, 0);
  const peakMonth = data.reduce((max, m) => (m.total > max.total ? m : max), data[0]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{year} Monthly Spending by Source</CardTitle>
        <div className="flex gap-4 text-sm text-muted-foreground">
          <span>Total: <strong className="text-foreground">{formatCurrency(totalSpend)}</strong></span>
          {peakMonth && <span>Peak: <strong className="text-foreground">{MONTH_LABELS[data.indexOf(peakMonth)]} ({formatCurrency(peakMonth.total)})</strong></span>}
        </div>
      </CardHeader>
      <CardContent>
        {chartData.some((d) => Object.keys(d).length > 1) ? (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                formatter={(value, name) => [formatCurrency(Number(value)), String(name)]}
                contentStyle={{ fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {[...sourceSet.entries()].map(([name, color]) => (
                <Bar key={name} dataKey={name} stackId="stack" fill={color} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
            No data for {year}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
