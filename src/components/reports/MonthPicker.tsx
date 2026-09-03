"use client";

import { useRouter } from "next/navigation";

interface Props {
  value?: number;
  paramName?: string;
  yearParamName?: string;
  year: number;
}

const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `${i + 1}月` }));

export function MonthPicker({ value, paramName = "month", yearParamName = "year", year }: Props) {
  const router = useRouter();

  return (
    <select
      value={value ?? "all"}
      onChange={(e) => {
        const params = new URLSearchParams();
        params.set(yearParamName, String(year));
        if (e.target.value !== "all") params.set(paramName, e.target.value);
        router.push(`?${params.toString()}`);
      }}
      className="h-9 px-3 text-sm border rounded-md bg-background"
    >
      <option value="all">All Months</option>
      {MONTHS.map((m) => (
        <option key={m.value} value={m.value}>{m.label}</option>
      ))}
    </select>
  );
}
