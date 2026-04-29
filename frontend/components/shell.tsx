"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Bell, Cable, LayoutDashboard, Settings, Users } from "lucide-react";
import { apiFetch } from "../lib/api";
import { cn } from "../lib/utils";

const navItems = [
  { href: "/dashboard", label: "仪表盘", icon: LayoutDashboard },
  { href: "/users", label: "用户利润", icon: Users },
  { href: "/models", label: "模型利润", icon: BarChart3 },
  { href: "/channels", label: "渠道健康", icon: Cable },
  { href: "/alerts", label: "告警中心", icon: Bell },
  { href: "/settings", label: "系统设置", icon: Settings }
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [pathname, setPathname] = useState("/dashboard");
  const [range, setRange] = useState("7d");

  useEffect(() => {
    const updateFromLocation = () => {
      setPathname(window.location.pathname);
      const params = new URLSearchParams(window.location.search);
      setRange(params.get("range") ?? "7d");
    };

    if (typeof window !== "undefined") {
      updateFromLocation();
    }
  }, []);

  function switchRange(nextRange: string) {
    if (typeof window === "undefined") {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    params.set("range", nextRange);
    window.location.href = `${window.location.pathname}?${params.toString()}`;
  }

  async function logout() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
    } finally {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("profit_guard_token");
        window.location.href = "/login";
      }
    }
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-[1600px] gap-6 p-4">
        <aside className="hidden w-64 shrink-0 rounded-3xl bg-slate-950 p-5 text-white shadow-card lg:block">
          <div className="mb-8">
            <div className="text-xs uppercase tracking-[0.35em] text-emerald-300">Profit Guard</div>
            <div className="mt-3 text-2xl font-semibold">利润与风控助手</div>
            <div className="mt-2 text-sm text-slate-400">只读 NewAPI 数据库的外挂面板</div>
          </div>
          <nav className="space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition",
                    active ? "bg-emerald-500 text-slate-950" : "text-slate-300 hover:bg-slate-900 hover:text-white"
                  )}
                >
                  <Icon size={18} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>
        <main className="flex-1 rounded-[2rem] bg-white/90 p-5 shadow-card backdrop-blur">
          <header className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-sm text-slate-500">NewAPI 站长分析面板</div>
              <div className="text-2xl font-semibold text-slate-900">经营概览</div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {["1d", "7d", "30d"].map((item) => (
                <button
                  key={item}
                  onClick={() => switchRange(item)}
                  className={cn("rounded-full px-4 py-2 text-sm", range === item ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600")}
                >
                  {item}
                </button>
              ))}
              <button onClick={logout} className="rounded-full bg-orange-500 px-4 py-2 text-sm text-white">
                退出
              </button>
            </div>
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}
