"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface CategoryData {
  id: number | null;
  name: string;
  color: string;
  icon: string;
  amount: number;
  count: number;
  percentage: number;
}

interface Props {
  data: { total: number; categories: CategoryData[] };
  title?: string;
}

export function CategoryDonut({ data, title = "Category Breakdown" }: Props) {
  const top = data.categories.slice(0, 8);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        <p className="text-sm text-muted-foreground">Total: {formatCurrency(data.total)}</p>
      </CardHeader>
      <CardContent>
        {top.length > 0 ? (
          <>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={top} dataKey="amount" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85}>
                  {top.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip
                  formatter={(value, name) => [formatCurrency(Number(value)), String(name)]}
                  contentStyle={{ fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-1.5 mt-2">
              {top.map((c) => (
                <div key={c.id ?? c.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                    <span className="truncate max-w-[140px]">{c.icon} {c.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{c.percentage.toFixed(1)}%</span>
                    <span className="font-medium text-foreground">{formatCurrency(c.amount)}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">No data</div>
        )}
      </CardContent>
    </Card>
  );
}
