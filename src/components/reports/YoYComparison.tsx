"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface Props {
  data: {
    data: Record<string, string | number>[];
    year: number;
    compareYear: number;
    yearTotal: number;
    compareTotal: number;
  };
  year: number;
  compareYear: number;
}

const MONTH_LABELS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export function YoYComparison({ data, year, compareYear }: Props) {
  const chartData = data.data.map((d, i) => ({ ...d, month: MONTH_LABELS[i] ?? d.month }));
  const diff = data.yearTotal - data.compareTotal;
  const pct = data.compareTotal > 0 ? (diff / data.compareTotal) * 100 : 0;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Year-over-Year Comparison</CardTitle>
        <div className="flex gap-4 text-sm text-muted-foreground">
          <span>{year}: <strong className="text-foreground">{formatCurrency(data.yearTotal)}</strong></span>
          <span>{compareYear}: <strong className="text-foreground">{formatCurrency(data.compareTotal)}</strong></span>
          <span className={diff >= 0 ? "text-red-500" : "text-emerald-500"}>
            {diff >= 0 ? "+" : ""}{pct.toFixed(1)}%
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(v, n) => [formatCurrency(Number(v)), String(n)]} contentStyle={{ fontSize: 12 }} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey={String(year)} fill="#6366f1" radius={[2, 2, 0, 0]} />
            <Bar dataKey={String(compareYear)} fill="#e2e8f0" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
