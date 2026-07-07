"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Receipt,
  BarChart3,
  Tag,
  Settings,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/statements", label: "Statements", icon: FileText },
  { href: "/transactions", label: "Transactions", icon: Receipt },
  { href: "/reports/monthly", label: "Reports", icon: BarChart3, activePrefix: "/reports" },
  { href: "/categories", label: "Categories", icon: Tag },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex w-60 flex-col border-r bg-card h-full shrink-0">
      <div className="flex items-center gap-2 px-6 py-5 border-b">
        <TrendingUp className="h-6 w-6 text-primary" />
        <span className="text-xl font-bold tracking-tight">Finio</span>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon, activePrefix }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(activePrefix ?? href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="px-6 py-4 border-t">
        <p className="text-xs text-muted-foreground">Finio v0.1.0</p>
      </div>
    </aside>
  );
}
