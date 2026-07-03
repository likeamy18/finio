"use client";

import { useRouter } from "next/navigation";

interface Props {
  value: number;
  paramName?: string;
}

export function YearPicker({ value, paramName = "year" }: Props) {
  const router = useRouter();
  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

  return (
    <select
      value={value}
      onChange={(e) => router.push(`?${paramName}=${e.target.value}`)}
      className="h-9 px-3 text-sm border rounded-md bg-background"
    >
      {years.map((y) => (
        <option key={y} value={y}>{y}</option>
      ))}
    </select>
  );
}
