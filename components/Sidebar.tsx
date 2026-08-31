"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const NAV = [
  { href: "/", label: "Tổng quan", icon: "📊" },
  { href: "/kpi", label: "KPI nhân viên", icon: "🎯" },
  { href: "/pipeline", label: "Sale Pipeline", icon: "🧩" },
  { href: "/tasks", label: "Công việc", icon: "✅" },
  { href: "/customers", label: "Khách hàng", icon: "👥" },
  { href: "/sales", label: "Doanh số bán hàng", icon: "💰" },
  { href: "/settings", label: "Danh mục", icon: "⚙️" },
];

export default function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="w-60 shrink-0 border-r border-slate-200 bg-white flex flex-col">
      <div className="h-16 flex items-center gap-2 px-5 border-b border-slate-200">
        <span className="text-xl">🧭</span>
        <div>
          <div className="font-semibold text-slate-900 leading-tight">Sale B2B CRM</div>
          <div className="text-xs text-slate-500 leading-tight">Quản lý bán hàng</div>
        </div>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
              )}
            >
              <span className="text-base">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="px-5 py-4 text-xs text-slate-400 border-t border-slate-200">
        Công ty cổ phần ABC
      </div>
    </aside>
  );
}
