"use client";

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import Link from "next/link";

interface TrendPoint {
  date: string;
  amount: number;
  rollingAvg: number;
}

interface Props {
  data: TrendPoint[];
  days: number;
}

export function TrendLineChart({ data, days }: Props) {
  const overallAvg = data.length > 0 ? data.reduce((s, d) => s + d.amount, 0) / data.length : 0;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Spending Trend</CardTitle>
          <div className="flex gap-1 text-xs">
            {[90, 180, 365].map((d) => (
              <Link
                key={d}
                href={`?days=${d}`}
                className={`px-2 py-1 rounded ${days === d ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}
              >
                {d}d
              </Link>
            ))}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">Daily avg: {formatCurrency(Math.round(overallAvg))}</p>
      </CardHeader>
      <CardContent>
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(5)} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v, n) => [formatCurrency(Number(v)), n === "rollingAvg" ? "7-day avg" : "Daily"]} contentStyle={{ fontSize: 11 }} />
              <ReferenceLine y={overallAvg} stroke="#9ca3af" strokeDasharray="4 4" />
              <Line type="monotone" dataKey="amount" stroke="#e2e8f0" dot={false} strokeWidth={1} />
              <Line type="monotone" dataKey="rollingAvg" stroke="#6366f1" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">No data</div>
        )}
      </CardContent>
    </Card>
  );
}
