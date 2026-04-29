"use client";

import { useEffect } from "react";

export default function LoginPage() {
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("profit_guard_token", "dev-bypass");
      window.location.replace("/dashboard");
    }
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[2rem] bg-white p-8 shadow-card">
        <div className="text-sm uppercase tracking-[0.35em] text-emerald-700">Profit Guard</div>
        <h1 className="mt-3 text-3xl font-semibold text-slate-950">正在进入面板</h1>
        <p className="mt-2 text-sm text-slate-500">开发模式已启用免登录，正在自动跳转到仪表盘。</p>
        <a href="/dashboard" className="mt-6 inline-block rounded-2xl bg-slate-950 px-4 py-3 text-white">
          如果没有自动跳转，点这里进入
        </a>
      </div>
    </div>
  );
}
